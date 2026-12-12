/** Storage paths the upload flow generates: "<productId>/<uuid>.<jpg|png|webp>". Anything else is rejected. */
export function isProductImagePath(productId: string, path: string) {
  const [dir, file, ...rest] = path.split("/");
  return rest.length === 0 && dir === productId && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file ?? "");
}

/** Storage paths for a category's own photo: "categorias/<categoryId>/<uuid>.<jpg|png|webp>". */
export function isCategoryImagePath(categoryId: string, path: string) {
  const [root, dir, file, ...rest] = path.split("/");
  return rest.length === 0 && root === "categorias" && dir === categoryId && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file ?? "");
}

/** Any photo the admin flows put in the products bucket: a product photo, a category photo, or one uploaded straight to the library. */
export function isStoreImagePath(path: string) {
  return /^((categorias\/)?[0-9a-f-]{36}|libreria)\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path);
}

/** Photo types the uploads accept, with the extension each is stored under. */
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
