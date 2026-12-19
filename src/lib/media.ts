import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { storagePathOf } from "@/lib/product-editor";

const BUCKET = "products";

export type LibraryUse = { label: string; href: string };
export type LibraryImage = { url: string; path: string; size: number; createdAt: string; usedBy: LibraryUse[] };

/** Every file path in the bucket. Storage lists one folder level per call, so this walks the folders (products, categorias/<id>, libreria). */
async function listPaths(prefix = ""): Promise<{ path: string; size: number; createdAt: string }[]> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET).list(prefix, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw error;
  const out: { path: string; size: number; createdAt: string }[] = [];
  for (const item of data) {
    const path = prefix ? `${prefix}/${item.name}` : item.name;
    // Folders come back without an id; Supabase's placeholder files start with a dot.
    if (!item.id) out.push(...(await listPaths(path)));
    else if (!item.name.startsWith(".")) out.push({ path, size: Number(item.metadata?.size ?? 0), createdAt: item.created_at ?? "" });
  }
  return out;
}

/** Products and categories that use each photo URL. */
async function usage() {
  const db = supabaseAdmin();
  const [{ data: products }, { data: categories }] = await Promise.all([db.from("products").select("id, name, images"), db.from("categories").select("*")]);
  const map = new Map<string, LibraryUse[]>();
  const add = (url: string | null | undefined, use: LibraryUse) => url && map.set(url, [...(map.get(url) ?? []), use]);
  for (const p of (products ?? []) as { id: string; name: string; images: string[] }[]) p.images.forEach((u) => add(u, { label: p.name, href: `/admin/productos/${p.id}` }));
  for (const c of (categories ?? []) as { name: string; image?: string | null }[]) add(c.image, { label: `Categoría ${c.name}`, href: "/admin/productos/categorias" });
  return map;
}

/**
 * The image library: every photo in Storage, newest first, with who uses it. Unused ones included, so they can be reused or deleted.
 * shortcut: lists up to 1000 entries per folder; page through Storage if the catalog grows past that.
 */
export async function listLibrary(): Promise<LibraryImage[]> {
  const [paths, used] = await Promise.all([listPaths(), usage()]);
  const storage = supabaseAdmin().storage.from(BUCKET);
  return paths
    .map((f) => {
      const url = storage.getPublicUrl(f.path).data.publicUrl;
      return { url, path: f.path, size: f.size, createdAt: f.createdAt, usedBy: used.get(url) ?? [] };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Deletes these photos from Storage unless a product or a category still uses them (photos are shared through the library). */
export async function removeIfUnused(urls: string[]) {
  const db = supabaseAdmin();
  const unused: string[] = [];
  for (const url of new Set(urls)) {
    const path = storagePathOf(url);
    if (!path) continue;
    const [{ count: inProducts }, { count: inCategories }] = await Promise.all([
      db.from("products").select("id", { count: "exact", head: true }).contains("images", [url]),
      db.from("categories").select("id", { count: "exact", head: true }).eq("image", url),
    ]);
    if (!inProducts && !inCategories) unused.push(path);
  }
  if (unused.length) await db.storage.from(BUCKET).remove(unused);
  return unused.length;
}
