import { slugify } from "./slug";
import { isStoreImagePath } from "./upload-path";

export const SIZE_PRESETS = [
  { label: "S · M · L · XL", sizes: ["S", "M", "L", "XL"] },
  { label: "1 al 5", sizes: ["1", "2", "3", "4", "5"] },
  { label: "36 al 46", sizes: ["36", "38", "40", "42", "44", "46"] },
  { label: "Talle único", sizes: ["Único"] },
];

export const variantKey = (color: string, size: string) => `${color}|${size}`;

const MAX_INITIAL = 100_000;

/** New color × size combos to create (existing ones are left alone), each with its sanitized initial stock. */
export function planVariants(input: {
  slug: string;
  colors: string[];
  sizes: string[];
  existing: { color: string; size: string }[];
  stock: Record<string, number>;
}) {
  const have = new Set(input.existing.map((v) => variantKey(v.color, v.size)));
  return input.colors.flatMap((color) =>
    input.sizes
      .filter((size) => !have.has(variantKey(color, size)))
      .map((size) => {
        const raw = Math.floor(Number(input.stock[variantKey(color, size)]) || 0);
        return {
          color,
          size,
          sku: slugify(`${input.slug}-${color}-${size}`).toUpperCase(),
          initial: Math.min(MAX_INITIAL, Math.max(0, raw)),
        };
      }),
  );
}

const MARKER = "/storage/v1/object/public/products/";

/** An image may be kept if the product already had it, or if it is any photo in the store's library (this product's uploads, other products', categories'). */
export function imageUrlAllowed(url: string, current: string[]) {
  if (current.includes(url)) return true;
  const i = url.indexOf(MARKER);
  return i > 0 && url.startsWith("https://") && isStoreImagePath(url.slice(i + MARKER.length));
}

export const storagePathOf = (url: string) => (url.includes(MARKER) ? url.split(MARKER)[1] : null);
