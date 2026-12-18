import { describe, it, expect } from "vitest";
import { buildStats, statsFrom, type StatOrder } from "@/lib/stats";

const order = (created_at: string, o: Partial<StatOrder> = {}): StatOrder => ({
  created_at,
  origin: "web",
  price_type: "minorista",
  subtotal: 1000,
  discount: 0,
  total: 1000,
  seller_id: null,
  branch_id: null,
  order_items: [{ product_name: "Vestido Lino", quantity: 2, unit_price: 500, unit_cost: null }],
  ...o,
});

describe("buildStats", () => {
  const now = new Date("2026-12-14T15:00:00Z"); // lunes 14/12 12:00 en Argentina

  it("buckets by Argentine day and splits web and local", () => {
    const s = buildStats(
      [
        order("2026-12-14T02:00:00Z"), // domingo 13 23:00 AR
        order("2026-12-14T13:00:00Z", { origin: "local", total: 1200 }),
      ],
      7,
      now,
    );
    expect(s.daily).toHaveLength(7);
    expect(s.daily.at(-1)).toEqual({ day: "2026-12-14", web: 0, local: 1200 });
    expect(s.daily.at(-2)).toEqual({ day: "2026-12-13", web: 1000, local: 0 });
    expect(s.total).toBe(2200);
    expect(s.heat[6][23]).toBe(1); // domingo 23 h
    expect(s.heat[0][10]).toBe(1); // lunes 10 h
  });

  it("counts the previous period apart and ranks best sellers", () => {
    const s = buildStats(
      [
        order("2026-12-01T15:00:00Z"), // fuera de los 7 días: período anterior
        order("2026-11-20T15:00:00Z"), // antes del período anterior: no cuenta
        order("2026-12-10T15:00:00Z", { price_type: "mayorista", order_items: [{ product_name: "Faja", quantity: 12, unit_price: 300, unit_cost: null }] }),
        order("2026-12-11T15:00:00Z"),
        order("2026-12-12T15:00:00Z", { origin: "local", seller_id: "ana" }),
        order("2026-12-13T15:00:00Z", { origin: "local", seller_id: "ana", total: 500 }),
        order("2026-12-13T16:00:00Z", { origin: "local", seller_id: "beto", total: 2000 }),
        order("2026-12-13T17:00:00Z", { origin: "local", branch_id: "norte", total: 300, order_items: [] }),
        order("2026-12-13T18:00:00Z", { origin: "local", branch_id: "centro", total: 900, order_items: [] }),
      ],
      7,
      now,
    );
    expect(s.prevTotal).toBe(1000);
    expect(s.orders).toBe(7);
    expect(s.byBranch).toEqual([
      { id: "centro", amount: 900, sales: 1 },
      { id: "norte", amount: 300, sales: 1 },
    ]);
    expect(s.bySeller).toEqual([
      { id: "beto", amount: 2000, sales: 1 },
      { id: "ana", amount: 1500, sales: 2 },
    ]);
    expect(s.top.map((t) => t.name)).toEqual(["Faja", "Vestido Lino"]);
    expect(s.mayorista).toEqual({ pieces: 12, amount: 1000 });
    expect(s.minorista.pieces).toBe(8);
  });


  it("adds profit only for orders whose items all have a cost", () => {
    const items = (cost: number | null) => [
      { product_name: "Vestido Lino", quantity: 2, unit_price: 500, unit_cost: 300 },
      { product_name: "Faja", quantity: 1, unit_price: 200, unit_cost: cost },
    ];
    const s = buildStats(
      [
        order("2026-12-13T15:00:00Z", { subtotal: 1200, discount: 100, total: 1600, order_items: items(50) }), // 1100 − 650
        order("2026-12-13T16:00:00Z", { subtotal: 1200, order_items: items(null) }),
      ],
      7,
      now,
    );
    expect(s.profit).toEqual({ sales: 1100, profit: 450, missing: 1 });
  });
  it("starts the query window two periods back", () => {
    expect(statsFrom(7, now)).toBe("2026-12-01T03:00:00.000Z");
  });
});
