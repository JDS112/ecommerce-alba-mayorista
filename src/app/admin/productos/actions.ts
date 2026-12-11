"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseList, slugify } from "@/lib/slug";
import { isProductImagePath } from "@/lib/upload-path";

export type ActionState = { error?: string; message?: string } | undefined;

const BUCKET = "products";
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function refresh(productId?: string) {
  revalidatePath("/admin/productos");
  if (productId) revalidatePath(`/admin/productos/${productId}`);
  revalidatePath("/", "layout");
}

const productSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(140).optional(),
  description: z.string().trim().max(4000).default(""),
  categoryId: z.uuid().optional(),
  priceRetail: z.coerce.number().int().positive(),
  priceWholesale: z.coerce.number().int().positive(),
  featured: z.boolean(),
  active: z.boolean(),
});

export async function saveProductAction(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const raw = Object.fromEntries(form);
  const parsed = productSchema.safeParse({
    ...raw,
    id: raw.id || undefined,
    categoryId: raw.categoryId || undefined,
    featured: raw.featured === "on",
    active: raw.active === "on",
  });
  if (!parsed.success) return { error: "Revisá los datos: nombre y precios (enteros, mayores a 0) son obligatorios." };
  const d = parsed.data;
  const slug = slugify(d.slug || d.name);
  if (!slug) return { error: "El nombre necesita letras o números." };
  const row = {
    name: d.name,
    slug,
    description: d.description,
    category_id: d.categoryId ?? null,
    price_retail: d.priceRetail,
    price_wholesale: d.priceWholesale,
    featured: d.featured,
    active: d.active,
  };
  const db = supabaseAdmin();
  const { data, error } = d.id
    ? await db.from("products").update(row).eq("id", d.id).select("id").single()
    : await db.from("products").insert(row).select("id").single();
  if (error) return { error: error.code === "23505" ? "Ya existe un producto con esa URL (slug). Cambiala." : "No se pudo guardar." };
  refresh(data.id);
  if (!d.id) redirect(`/admin/productos/${data.id}`);
  return { message: "Producto guardado." };
}

async function getImages(productId: string) {
  const { data, error } = await supabaseAdmin().from("products").select("images").eq("id", productId).single();
  if (error) throw error;
  return data.images as string[];
}

// Photos go browser -> Storage via signed URLs: Vercel caps function request bodies at 4.5 MB.
export async function createImageUploadsAction(
  productId: string,
  files: { name: string; type: string; size: number }[],
): Promise<{ ok: true; uploads: { path: string; token: string }[] } | { ok: false; error: string }> {
  await requireAdmin();
  if (!z.uuid().safeParse(productId).success || files.length === 0 || files.length > 20) return { ok: false, error: "Elegí entre 1 y 20 fotos." };
  for (const f of files) {
    if (!IMAGE_TYPES[f.type]) return { ok: false, error: `${f.name}: solo JPG, PNG o WEBP.` };
    if (f.size > MAX_IMAGE_BYTES) return { ok: false, error: `${f.name}: máximo 5 MB.` };
  }
  const storage = supabaseAdmin().storage.from(BUCKET);
  const uploads = [];
  for (const f of files) {
    const path = `${productId}/${randomUUID()}.${IMAGE_TYPES[f.type]}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) return { ok: false, error: "No se pudo preparar la subida." };
    uploads.push({ path, token: data.token });
  }
  return { ok: true, uploads };
}

export async function attachImagesAction(productId: string, paths: string[]): Promise<ActionState> {
  await requireAdmin();
  if (!paths.every((p) => isProductImagePath(productId, p))) return { error: "Rutas de fotos inválidas." };
  const storage = supabaseAdmin().storage.from(BUCKET);
  const urls = paths.map((p) => storage.getPublicUrl(p).data.publicUrl);
  const images = await getImages(productId);
  await supabaseAdmin().from("products").update({ images: [...images, ...urls] }).eq("id", productId);
  refresh(productId);
  return { message: `${urls.length} foto(s) subida(s).` };
}

export async function removeImageAction(productId: string, url: string) {
  await requireAdmin();
  const images = await getImages(productId);
  await supabaseAdmin().from("products").update({ images: images.filter((u) => u !== url) }).eq("id", productId);
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  if (url.includes(marker)) await supabaseAdmin().storage.from(BUCKET).remove([url.split(marker)[1]]);
  refresh(productId);
}

export async function moveImageAction(productId: string, index: number, delta: -1 | 1) {
  await requireAdmin();
  const images = await getImages(productId);
  const j = index + delta;
  if (j < 0 || j >= images.length) return;
  [images[index], images[j]] = [images[j], images[index]];
  await supabaseAdmin().from("products").update({ images }).eq("id", productId);
  refresh(productId);
}

export async function addVariantsAction(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const productId = z.uuid().parse(form.get("productId"));
  const colors = parseList(String(form.get("colors") ?? ""));
  const sizes = parseList(String(form.get("sizes") ?? ""));
  if (colors.length === 0 || sizes.length === 0) return { error: "Cargá al menos un color y un talle." };
  if (colors.length * sizes.length > 200) return { error: "Demasiadas combinaciones de una vez." };
  const db = supabaseAdmin();
  const { data: product } = await db.from("products").select("slug").eq("id", productId).single();
  const rows = colors.flatMap((color) =>
    sizes.map((size) => ({ product_id: productId, color, size, sku: slugify(`${product?.slug}-${color}-${size}`).toUpperCase(), stock: 0 })),
  );
  // Existing color+size combos are skipped, so the form can be reused to add a new color.
  const { error } = await db.from("variants").upsert(rows, { onConflict: "product_id,color,size", ignoreDuplicates: true });
  if (error) return { error: error.code === "23505" ? "Hay un SKU repetido con otro producto." : "No se pudieron crear las variantes." };
  refresh(productId);
  return { message: "Variantes creadas con stock 0. Cargá el stock desde Stock." };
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
