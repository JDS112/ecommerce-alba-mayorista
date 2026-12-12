import { describe, it, expect } from "vitest";
import { repeatLines, type PastItem } from "@/lib/repeat-order";

const product = { id: "p1", name: "Jean Mom", slug: "jean-mom", images: ["a.jpg"], price_retail: 32000, price_wholesale: 23000, active: true };
const item = (over: Partial<PastItem> = {}): PastItem => ({ quantity: 3, color: "Negro", size: "M", variants: { id: "v1", stock: 10, products: product }, ...over });

describe("repeatLines", () => {
  it("rebuys at today's prices", () => {
    const { lines, skipped } = repeatLines([item()]);
    expect(skipped).toBe(0);
    expect(lines[0]).toMatchObject({ variantId: "v1", quantity: 3, priceWholesale: 23000, image: "a.jpg" });
  });
  it("caps the quantity at current stock", () => {
    expect(repeatLines([item({ variants: { id: "v1", stock: 2, products: product } })]).lines[0].quantity).toBe(2);
  });
  it("skips deleted, hidden and sold-out items", () => {
    const { lines, skipped } = repeatLines([
      item({ variants: null }),
      item({ variants: { id: "v2", stock: 5, products: { ...product, active: false } } }),
      item({ variants: { id: "v3", stock: 0, products: product } }),
      item(),
    ]);
    expect(skipped).toBe(3);
    expect(lines).toHaveLength(1);
  });
});
