"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slug";
import { imageUrlAllowed, planVariants, storagePathOf } from "@/lib/product-editor";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, isStoreImagePath } from "@/lib/upload-path";
import { listLibrary, removeIfUnused, type LibraryImage } from "@/lib/media";

export type ActionState = { error?: string; message?: string } | undefined;

const BUCKET = "products";

function refresh(productId?: string) {
  revalidatePath("/admin/productos");
  if (productId) revalidatePath(`/admin/productos/${productId}`);
  revalidatePath("/admin/stock");
  revalidatePath("/", "layout");
}

const label = z.string().trim().min(1).max(40);

const productSchema = z.object({
  id: z.uuid(),
  isNew: z.boolean(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(4000),
  categoryId: z.uuid().nullable(),
  priceRetail: z.number().int().positive().max(100_000_000),
  priceWholesale: z.number().int().positive().max(100_000_000),
  cost: z.number().int().nonnegative().max(100_000_000).nullable(),
  featured: z.boolean(),
  active: z.boolean(),
  images: z.array(z.string().url()).max(30),
  colors: z.array(label).max(30),
  sizes: z.array(label).max(30),
  stock: z.record(z.string(), z.number()),
  stockBranchId: z.uuid(),
});

export type ProductInput = z.input<typeof productSchema>;

/** Saves the whole product page at once: data, photo order, new color × size variants and their initial stock. */
export async function saveProductAction(input: ProductInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá los datos: nombre y los dos precios (enteros, mayores a 0) son obligatorios." };
  const d = parsed.data;
  if (d.colors.length * d.sizes.length > 300) return { ok: false, error: "Demasiadas combinaciones de color y talle." };
  const slug = slugify(d.slug || d.name);
  if (!slug) return { ok: false, error: "El nombre necesita letras o números." };

  const db = supabaseAdmin();
  const { data: current } = await db.from("products").select("images, variants(color, size)").eq("id", d.id).maybeSingle();
  if (!d.isNew && !current) return { ok: false, error: "El producto ya no existe." };
  if (d.isNew && current) return { ok: false, error: "Ese producto ya fue creado. Recargá la página." };
  const currentImages = (current?.images as string[] | undefined) ?? [];
  if (!d.images.every((u) => imageUrlAllowed(u, currentImages))) return { ok: false, error: "Hay fotos que no son de la tienda." };

  const row = {
    name: d.name,
    slug,
    description: d.description,
    category_id: d.categoryId,
    price_retail: d.priceRetail,
    price_wholesale: d.priceWholesale,
    cost: d.cost,
    featured: d.featured,
    active: d.active,
    images: d.images,
  };
  const { error } = d.isNew ? await db.from("products").insert({ id: d.id, ...row }) : await db.from("products").update(row).eq("id", d.id);
  if (error) return { ok: false, error: error.code === "23505" ? "Ya existe otro producto con esa URL. Cambiá el nombre o la URL." : "No se pudo guardar el producto." };

  // Photos are shared through the library: a removed photo is deleted from Storage only if nothing else uses it.
  await removeIfUnused(currentImages.filter((u) => !d.images.includes(u)));

  // shortcut: product, variants and stock are separate writes, not one transaction; a failure midway leaves the product saved and reports which part failed.
  const plan = planVariants({
    slug,
    colors: d.colors,
    sizes: d.sizes,
    existing: (current?.variants as { color: string; size: string }[] | undefined) ?? [],
    stock: d.stock,
  });
  if (plan.length) {
    const { data: created, error: vErr } = await db
      .from("variants")
      .upsert(
        plan.map((p) => ({ product_id: d.id, color: p.color, size: p.size, sku: p.sku, stock: 0 })),
        { onConflict: "product_id,color,size", ignoreDuplicates: true },
      )
      .select("id, color, size");
    if (vErr) {
      refresh(d.id);
      return { ok: false, error: vErr.code === "23505" ? "Producto guardado, pero hay un código (SKU) repetido con otro producto." : "Producto guardado, pero no se pudieron crear los talles." };
    }
    // Initial stock goes through adjust_stock so it shows in the movement history.
    for (const v of created ?? []) {
      const qty = plan.find((p) => p.color === v.color && p.size === v.size)?.initial ?? 0;
      if (qty > 0) await db.rpc("adjust_stock", { p_variant_id: v.id, p_delta: qty, p_note: "Stock inicial", p_user_id: user.id, p_branch_id: d.stockBranchId });
    }
  }
  refresh(d.id);
  return { ok: true, id: d.id };
}

// Photos go browser -> Storage via signed URLs: Vercel caps function request bodies at 4.5 MB.
// shortcut: photos uploaded for a product that is never saved stay in Storage as orphans; clean up by hand if it matters.
export async function createImageUploadsAction(
  productId: string,
  files: { name: string; type: string; size: number }[],
): Promise<{ ok: true; uploads: { path: string; token: string; publicUrl: string }[] } | { ok: false; error: string }> {
  await requireAdmin();
  if (!z.uuid().safeParse(productId).success || files.length === 0 || files.length > 20) return { ok: false, error: "Elegí entre 1 y 20 fotos." };
  for (const f of files) {
    if (!IMAGE_TYPES[f.type]) return { ok: false, error: `${f.name}: solo JPG, PNG o WEBP.` };
    if (f.size > MAX_IMAGE_BYTES) return { ok: false, error: `${f.name}: pesa más de 5 MB.` };
  }
  const storage = supabaseAdmin().storage.from(BUCKET);
  const uploads = [];
  for (const f of files) {
    const path = `${productId}/${randomUUID()}.${IMAGE_TYPES[f.type]}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) return { ok: false, error: "No se pudo preparar la subida." };
    uploads.push({ path, token: data.token, publicUrl: storage.getPublicUrl(path).data.publicUrl });
  }
  return { ok: true, uploads };
}

/** Quick toggles from the product list: visible in the store, featured on the home page. */
export async function setProductFlagAction(productId: string, flag: "active" | "featured", value: boolean): Promise<ActionState> {
  await requireAdmin();
  if (!z.uuid().safeParse(productId).success || (flag !== "active" && flag !== "featured")) return { error: "Pedido inválido." };
  const { error } = await supabaseAdmin().from("products").update({ [flag]: value === true }).eq("id", productId);
  if (error) return { error: "No se pudo cambiar el producto." };
  refresh(productId);
  return { message: "Listo." };
}

/** Deletes a product only when it has no stock left, so stock is never lost silently. Orders keep their own copy of name, color and size. */
export async function deleteProductAction(productId: string): Promise<ActionState> {
  await requireAdmin();
  if (!z.uuid().safeParse(productId).success) return { error: "Pedido inválido." };
  const db = supabaseAdmin();
  const { data: p } = await db.from("products").select("images, variants(stock)").eq("id", productId).maybeSingle();
  if (!p) return { error: "El producto ya no existe." };
  if ((p.variants as { stock: number }[]).some((v) => v.stock !== 0)) return { error: "Tiene stock. Dejalo en 0 o ocultalo en vez de eliminarlo." };
  const { error } = await db.from("products").delete().eq("id", productId);
  if (error) return { error: "No se pudo eliminar el producto." };
  await removeIfUnused((p.images as string[]) ?? []);
  refresh();
  return { message: "Producto eliminado." };
}

export async function deleteVariantAction(productId: string, variantId: string) {
  await requireAdmin();
  // Only empty variants can go, so stock is never lost silently.
  await supabaseAdmin().from("variants").delete().eq("id", variantId).eq("stock", 0);
  refresh(productId);
}

export async function saveCategoryAction(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 60) return { error: "Nombre de categoría inválido." };
  const { error } = await supabaseAdmin().from("categories").insert({ name, slug: slugify(name), sort: Number(form.get("sort")) || 0 });
  if (error) return { error: error.code === "23505" ? "Esa categoría ya existe." : "No se pudo guardar." };
  refresh();
  return { message: "Categoría creada." };
}

export async function deleteCategoryAction(categoryId: string) {
  await requireAdmin();
  await supabaseAdmin().from("categories").delete().eq("id", categoryId); // products keep existing, uncategorized
  refresh();
}

/** Signed upload for a category's own photo, same limits as product photos. */
export async function createCategoryUploadAction(
  categoryId: string,
  file: { name: string; type: string; size: number },
): Promise<{ ok: true; path: string; token: string; publicUrl: string } | { ok: false; error: string }> {
  await requireAdmin();
  if (!z.uuid().safeParse(categoryId).success) return { ok: false, error: "Pedido inválido." };
  if (!IMAGE_TYPES[file.type]) return { ok: false, error: "Solo JPG, PNG o WEBP." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "La foto pesa más de 5 MB." };
  const storage = supabaseAdmin().storage.from(BUCKET);
  const path = `categorias/${categoryId}/${randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error) return { ok: false, error: "No se pudo preparar la subida." };
  return { ok: true, path, token: data.token, publicUrl: storage.getPublicUrl(path).data.publicUrl };
}

/** Sets (or clears, with null) the photo of a category card. Accepts only photos in this store's bucket; drops the previous own upload. */
export async function setCategoryImageAction(categoryId: string, url: string | null): Promise<ActionState> {
  await requireAdmin();
  if (!z.uuid().safeParse(categoryId).success) return { error: "Pedido inválido." };
  if (url !== null) {
    const path = storagePathOf(url);
    if (!path || !url.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://") || !isStoreImagePath(path)) return { error: "Esa foto no es de la tienda." };
  }
  const db = supabaseAdmin();
  const { data: before, error: readError } = await db.from("categories").select("image").eq("id", categoryId).maybeSingle();
  if (readError) return { error: readError.message.includes("image") ? "Falta aplicar la migración 0005_category_image.sql en Supabase." : "No se pudo leer la categoría." };
  const { error } = await db.from("categories").update({ image: url }).eq("id", categoryId);
  if (error) return { error: "No se pudo guardar la foto." };
  if (before?.image && before.image !== url) await removeIfUnused([before.image]);
  refresh();
  revalidatePath("/");
  return { message: url ? "Foto guardada." : "Vuelve a la foto automática." };
}

/** The image library: every uploaded photo the store uses, for the pickers in products and categories. */
export async function listImageLibraryAction(): Promise<LibraryImage[]> {
  await requireAdmin();
  return listLibrary();
}
