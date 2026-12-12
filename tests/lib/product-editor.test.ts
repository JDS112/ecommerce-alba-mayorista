import { describe, it, expect } from "vitest";
import { planVariants, imageUrlAllowed, SIZE_PRESETS } from "@/lib/product-editor";

const P = "0b3c1a52-6f1e-4b8a-9a55-1c2d3e4f5a6b";
const BASE = "https://x.supabase.co/storage/v1/object/public/products/";

describe("planVariants", () => {
  it("creates every color × size combo not already present, with SKU and initial stock", () => {
    const plan = planVariants({
      slug: "vestido-lino",
      colors: ["Negro", "Rosa viejo"],
      sizes: ["S", "M"],
      existing: [{ color: "Negro", size: "S" }],
      stock: { "Negro|M": 4, "Rosa viejo|S": 0, "Negro|S": 9 },
    });
    expect(plan.map((p) => `${p.color}/${p.size}/${p.initial}`)).toEqual(["Negro/M/4", "Rosa viejo/S/0", "Rosa viejo/M/0"]);
    expect(plan[0].sku).toBe("VESTIDO-LINO-NEGRO-M");
  });

  it("ignores negative, decimal or absurd quantities", () => {
    const plan = planVariants({ slug: "x", colors: ["A"], sizes: ["U"], existing: [], stock: { "A|U": -3 } });
    expect(plan[0].initial).toBe(0);
    expect(planVariants({ slug: "x", colors: ["A"], sizes: ["U"], existing: [], stock: { "A|U": 2.7 } })[0].initial).toBe(2);
    expect(planVariants({ slug: "x", colors: ["A"], sizes: ["U"], existing: [], stock: { "A|U": 1e9 } })[0].initial).toBe(100000);
  });
});

describe("imageUrlAllowed", () => {
  it("accepts library photos (any product or category upload) and images it already had", () => {
    expect(imageUrlAllowed(`${BASE}${P}/1f0e2d3c-4b5a-4968-8776-655443322110.jpg`, [])).toBe(true);
    expect(imageUrlAllowed(`${BASE}categorias/${P}/1f0e2d3c-4b5a-4968-8776-655443322110.jpg`, [])).toBe(true);
    expect(imageUrlAllowed("https://placehold.co/800x1000/png", ["https://placehold.co/800x1000/png"])).toBe(true);
  });
  it("rejects foreign URLs and files outside the library paths", () => {
    expect(imageUrlAllowed("https://evil.com/a.jpg", [])).toBe(false);
    expect(imageUrlAllowed(`${BASE}otro/1f0e2d3c-4b5a-4968-8776-655443322110.jpg`, [])).toBe(false);
  });
});

describe("SIZE_PRESETS", () => {
  it("offers the brand's size runs", () => {
    expect(SIZE_PRESETS.map((p) => p.sizes.join(" "))).toEqual(["S M L XL", "1 2 3 4 5", "36 38 40 42 44 46", "Único"]);
  });
});
