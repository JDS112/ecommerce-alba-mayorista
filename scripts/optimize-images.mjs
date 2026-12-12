// Recompresses every photo in the "products" bucket that weighs 1 MB or more into a JPEG under 1 MB.
// Each one is saved as a new .jpg next to the old file; products and categories that used the old URL are pointed at the new one, then the old file is removed.
// Originals are saved first to a backup folder. Usage: node scripts/optimize-images.mjs [--dry] [--backup <dir>]
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const LIMIT = 1024 * 1024;
const TARGET = 900 * 1024; // leave headroom under 1 MB
const BUCKET = "products";
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const backupDir = args.includes("--backup") ? args[args.indexOf("--backup") + 1] : null;

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const storage = db.storage.from(BUCKET);
const urlOf = (p) => storage.getPublicUrl(p).data.publicUrl;

async function list(prefix = "") {
  const { data, error } = await storage.list(prefix, { limit: 1000 });
  if (error) throw error;
  const out = [];
  for (const item of data) {
    const p = prefix ? `${prefix}/${item.name}` : item.name;
    if (!item.id) out.push(...(await list(p)));
    else if (!item.name.startsWith(".")) out.push({ path: p, size: Number(item.metadata?.size ?? 0), type: item.metadata?.mimetype ?? "" });
  }
  return out;
}

/** JPEG (transparent PNGs flattened on white), long side at most 2000 px, quality stepped down until it fits under TARGET. */
async function recompress(buf) {
  let out;
  for (const [side, quality] of [[2000, 82], [2000, 74], [1800, 68], [1600, 62], [1400, 58]]) {
    out = await sharp(buf).rotate().flatten({ background: "#ffffff" }).resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (out.length <= TARGET) break;
  }
  return out;
}

const files = await list();
const heavy = files.filter((f) => f.size >= LIMIT);
console.log(`${files.length} fotos, ${heavy.length} pesan 1 MB o más.`);
if (dry) {
  for (const f of heavy) console.log(`  ${(f.size / 1024 / 1024).toFixed(2)} MB  ${f.type}  ${f.path}`);
  process.exit(0);
}
if (!backupDir) throw new Error("Falta --backup <carpeta> para guardar los originales.");

let saved = 0;
for (const f of heavy) {
  const { data, error } = await storage.download(f.path);
  if (error) {
    console.log(`  ✗ no se pudo bajar ${f.path}`);
    continue;
  }
  const buf = Buffer.from(await data.arrayBuffer());
  const dest = path.join(backupDir, f.path);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, buf); // keep the original before changing anything
  const out = await recompress(buf);
  const newPath = `${path.posix.dirname(f.path)}/${randomUUID()}.jpg`.replace(/^\.\//, "");
  const { error: upErr } = await storage.upload(newPath, out, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (upErr) {
    console.log(`  ✗ no se pudo subir ${newPath}: ${upErr.message}`);
    continue;
  }
  // Point every product and category at the new file before removing the old one.
  const oldUrl = urlOf(f.path);
  const newUrl = urlOf(newPath);
  const { data: prods, error: pErr } = await db.from("products").select("id, images").contains("images", [oldUrl]);
  if (pErr) {
    console.log(`  ✗ no se pudieron leer productos para ${f.path}; queda el original`);
    continue;
  }
  let ok = true;
  for (const p of prods) {
    const { error } = await db.from("products").update({ images: p.images.map((u) => (u === oldUrl ? newUrl : u)) }).eq("id", p.id);
    if (error) ok = false;
  }
  const { error: cErr } = await db.from("categories").update({ image: newUrl }).eq("image", oldUrl);
  if (cErr && !cErr.message.includes("image")) ok = false;
  if (!ok) {
    console.log(`  ✗ no se pudieron actualizar las referencias de ${f.path}; queda el original`);
    continue;
  }
  await storage.remove([f.path]);
  saved += buf.length - out.length;
  console.log(`  ✓ ${(buf.length / 1024 / 1024).toFixed(2)} MB → ${(out.length / 1024).toFixed(0)} KB  ${f.path} → ${newPath} (${prods.length} productos)`);
}
console.log(`Listo. Ahorro: ${(saved / 1024 / 1024).toFixed(1)} MB. Originales en ${backupDir}`);
