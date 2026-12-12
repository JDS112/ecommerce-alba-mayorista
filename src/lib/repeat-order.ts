import type { CartLine } from "./pricing";

export type PastItem = {
  quantity: number;
  color: string;
  size: string;
  variants: {
    id: string;
    stock: number;
    products: { id: string; name: string; slug: string; images: string[]; price_retail: number; price_wholesale: number; active: boolean } | null;
  } | null;
};

/** Cart lines to rebuy an old order today: current prices, capped at current stock; gone, hidden or sold-out items are counted as skipped. */
export function repeatLines(items: PastItem[]): { lines: CartLine[]; skipped: number } {
  const lines: CartLine[] = [];
  let skipped = 0;
  for (const i of items) {
    const v = i.variants;
    const p = v?.products;
    if (!v || !p || !p.active || v.stock < 1) {
      skipped++;
      continue;
    }
    lines.push({
      variantId: v.id,
      productId: p.id,
      productName: p.name,
      slug: p.slug,
      image: p.images[0] ?? null,
      color: i.color,
      size: i.size,
      quantity: Math.min(i.quantity, v.stock),
      priceRetail: p.price_retail,
      priceWholesale: p.price_wholesale,
    });
  }
  return { lines, skipped };
}
