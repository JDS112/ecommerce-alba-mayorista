"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { storagePathOf } from "@/lib/product-editor";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, isStoreImagePath } from "@/lib/upload-path";
import { removeIfUnused } from "@/lib/media";

/** Signed uploads straight into the library (libreria/<uuid>.<ext>), not tied to any product yet. */
export async function createLibraryUploadsAction(
  files: { name: string; type: string; size: number }[],
): Promise<{ ok: true; uploads: { path: string; token: string }[] } | { ok: false; error: string }> {
  await requireAdmin();
  if (files.length === 0 || files.length > 30) return { ok: false, error: "Elegí entre 1 y 30 fotos." };
  for (const f of files) {
    if (!IMAGE_TYPES[f.type]) return { ok: false, error: `${f.name}: solo JPG, PNG o WEBP.` };
    if (f.size > MAX_IMAGE_BYTES) return { ok: false, error: `${f.name}: pesa más de 5 MB.` };
  }
  const storage = supabaseAdmin().storage.from("products");
  const uploads = [];
  for (const f of files) {
    const path = `libreria/${randomUUID()}.${IMAGE_TYPES[f.type]}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) return { ok: false, error: "No se pudo preparar la subida." };
    uploads.push({ path, token: data.token });
  }
  return { ok: true, uploads };
}

/** Deletes library photos; any that a product or category still uses are kept and counted. */
export async function deleteImagesAction(urls: string[]): Promise<{ deleted: number; kept: number } | { error: string }> {
  await requireAdmin();
  if (!Array.isArray(urls) || urls.length === 0 || urls.length > 200) return { error: "Pedido inválido." };
  if (!urls.every((u) => typeof u === "string" && isStoreImagePath(storagePathOf(u) ?? ""))) return { error: "Hay fotos que no son de la tienda." };
  const deleted = await removeIfUnused(urls);
  revalidatePath("/admin/imagenes");
  return { deleted, kept: urls.length - deleted };
}

