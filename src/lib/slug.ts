export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "Negro, Blanco ,," -> ["Negro", "Blanco"]; exact duplicates removed, order kept. */
export function parseList(text: string) {
  return [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];
}
