export type PriceType = "minorista" | "mayorista";

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  slug: string;
  image: string | null;
  color: string;
  size: string;
  quantity: number;
  priceRetail: number;
  priceWholesale: number;
}

/** Display-only mirror of place_order's rule (supabase/migrations/0002_functions.sql); the DB is authoritative. */
export function priceCart<L extends CartLine>(lines: L[], wholesaleMinQty: number) {
  const totalQty = lines.reduce((n, l) => n + l.quantity, 0);
  const priceType: PriceType = totalQty >= wholesaleMinQty ? "mayorista" : "minorista";
  const priced = lines.map((l) => {
    const unitPrice = priceType === "mayorista" ? l.priceWholesale : l.priceRetail;
    return { ...l, unitPrice, lineTotal: unitPrice * l.quantity };
  });
  return {
    priceType,
    totalQty,
    missingForWholesale: Math.max(0, wholesaleMinQty - totalQty),
    subtotal: priced.reduce((n, l) => n + l.lineTotal, 0),
    lines: priced,
  };
}
