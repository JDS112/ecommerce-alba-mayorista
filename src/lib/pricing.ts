export type PriceType = "minorista" | "mayorista";
export type DiscountKind = "porcentaje" | "monto";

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

/** What the discount takes off; null when it is not valid for this subtotal. Mirrors place_local_sale (0006_discount.sql). */
export function discountAmount(kind: DiscountKind, raw: string, subtotal: number): number | null {
  if (raw.trim() === "") return 0;
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) return null;
  if (kind === "porcentaje") return value <= 100 ? Math.round((subtotal * value) / 100) : null;
  return Number.isInteger(value) && value <= subtotal ? value : null;
}
