import { describe, it, expect } from "vitest";
import { parseFilters, filterProducts, type ListProduct } from "@/lib/product-filters";

const p = (o: Partial<ListProduct> & { name: string }): ListProduct => ({
  id: o.name,
  active: true,
  featured: false,
  price_retail: 10000,
  price_wholesale: 7000,
  created_at: "2026-12-01T00:00:00Z",
  category_id: null,
  variants: [{ stock: 5, sku: null, color: "Negro" }],
  ...o,
});

const rows = [
  p({ name: "Vestido Lino Midi", category_id: "c1", price_retail: 45000, variants: [{ stock: 1, sku: "VLM-NEG-M", color: "Negro" }, { stock: 8, sku: null, color: "Rosa viejo" }] }),
  p({ name: "Faja Moldeadora", category_id: "c2", price_retail: 20000, variants: [{ stock: 0, sku: null, color: "Nude" }] }),
  p({ name: "Campera Rompeviento", active: false, created_at: "2026-12-10T00:00:00Z", price_retail: 60000 }),
  p({ name: "Vestido Saten", featured: true, category_id: "c1", variants: [] }),
];

describe("parseFilters", () => {
  it("falls back to safe defaults on unknown values", () => {
    expect(parseFilters({ estado: "x", stock: ["poco"], orden: "hack", q: "  vestido " })).toEqual({
      q: "vestido",
      categoria: "",
      estado: "todos",
      stock: "todos",
      orden: "nombre",
    });
  });
});

describe("filterProducts", () => {
  const run = (sp: Record<string, string>) => filterProducts(rows, parseFilters(sp), 3).map((r) => r.name);

  it("searches name, SKU and color without accents or case", () => {
    expect(run({ q: "VESTIDO" })).toEqual(["Vestido Lino Midi", "Vestido Saten"]);
    expect(run({ q: "vlm-neg" })).toEqual(["Vestido Lino Midi"]);
    expect(run({ q: "rosa" })).toEqual(["Vestido Lino Midi"]);
    expect(run({ q: "saten" })).toEqual(["Vestido Saten"]);
  });

  it("filters by category, including uncategorized", () => {
    expect(run({ categoria: "c1" })).toEqual(["Vestido Lino Midi", "Vestido Saten"]);
    expect(run({ categoria: "sin" })).toEqual(["Campera Rompeviento"]);
  });

  it("filters by state", () => {
    expect(run({ estado: "ocultos" })).toEqual(["Campera Rompeviento"]);
    expect(run({ estado: "destacados" })).toEqual(["Vestido Saten"]);
    expect(run({ estado: "visibles" })).toHaveLength(3);
  });

  it("filters by stock: low means some variant at or under the threshold, sold out means nothing left", () => {
    expect(run({ stock: "poco" })).toEqual(["Faja Moldeadora", "Vestido Lino Midi"].sort());
    expect(run({ stock: "agotados" })).toEqual(["Faja Moldeadora", "Vestido Saten"]);
    expect(run({ stock: "con" })).toEqual(["Campera Rompeviento", "Vestido Lino Midi"]);
  });

  it("sorts", () => {
    expect(run({ orden: "recientes" })[0]).toBe("Campera Rompeviento");
    expect(run({ orden: "precio-desc" })[0]).toBe("Campera Rompeviento");
    expect(run({ orden: "precio-asc" })[0]).toBe("Vestido Saten");
    expect(run({ orden: "stock" })[0]).toBe("Faja Moldeadora");
  });
});
