"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { slugify } from "@/lib/slug";
import { imageUrlAllowed, planVariants, storagePathOf } from "@/lib/product-editor";

export type ActionState = { error?: string; message?: string } | undefined;

const BUCKET = "products";
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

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
  featured: z.boolean(),
  active: z.boolean(),
  images: z.array(z.string().url()).max(30),
  colors: z.array(label).max(30),
  sizes: z.array(label).max(30),
  stock: z.record(z.string(), z.number()),
});

export type ProductInput = z.input<typeof productSchema>;

/** Saves the whole product page at once: data, photo order, new color × size variants and their initial stock. */
export async function saveProductAction(input: ProductInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await requireAdmin();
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
  if (!d.images.every((u) => imageUrlAllowed(d.id, u, currentImages))) return { ok: false, error: "Hay fotos que no pertenecen a este producto." };

  const row = {
    name: d.name,
    slug,
    description: d.description,
    category_id: d.categoryId,
    price_retail: d.priceRetail,
    price_wholesale: d.priceWholesale,
    featured: d.featured,
    active: d.active,
    images: d.images,
  };
  const { error } = d.isNew ? await db.from("products").insert({ id: d.id, ...row }) : await db.from("products").update(row).eq("id", d.id);
  if (error) return { ok: false, error: error.code === "23505" ? "Ya existe otro producto con esa URL. Cambiá el nombre o la URL." : "No se pudo guardar el producto." };

  const removed = currentImages.filter((u) => !d.images.includes(u)).map(storagePathOf).filter((p): p is string => !!p);
  if (removed.length) await db.storage.from(BUCKET).remove(removed);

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
      if (qty > 0) await db.rpc("adjust_stock", { p_variant_id: v.id, p_delta: qty, p_note: "Stock inicial" });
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
