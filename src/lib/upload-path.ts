/** Storage paths the upload flow generates: "<productId>/<uuid>.<jpg|png|webp>". Anything else is rejected. */
export function isProductImagePath(productId: string, path: string) {
  const [dir, file, ...rest] = path.split("/");
  return rest.length === 0 && dir === productId && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(file ?? "");
}
