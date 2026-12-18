import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, asUser, seedBranchStock } from "./harness";

let db: PGlite;
let supplier: string;
let m: string; // stock 5
let l: string; // stock 0
let branch: string;
const OWNER = "00000000-0000-0000-0000-0000000000b1";

const buy = (items: unknown[], supplierId = supplier) =>
  asService(db, (tx) =>
    tx.query<{ id: string }>("select register_purchase($1, $2::jsonb, 'remito 12', $3, $4) as id", [supplierId, JSON.stringify(items), OWNER, branch]),
  ).then((r) => r.rows[0].id);

beforeEach(async () => {
  db = await createDb();
  await db.query("insert into auth.users (id) values ($1)", [OWNER]);
  await db.query("insert into admins (user_id, name, role) values ($1, 'Dueña', 'duena')", [OWNER]);
  supplier = (await db.query<{ id: string }>("insert into suppliers (name) values ('Textil Sur') returning id")).rows[0].id;
  await db.query("insert into products (name, slug, price_retail, price_wholesale, cost) values ('Jean', 'jean', 1000, 800, 300)");
  const { rows } = await db.query<{ id: string }>(
    "insert into variants (product_id, color, size, stock) select id, 'Azul', s, st from products, (values ('M', 5), ('L', 0)) t(s, st) returning id",
  );
  [m, l] = rows.map((r) => r.id);
  branch = await seedBranchStock(db);
});

describe("register_purchase", () => {
  it("adds stock, logs 'compra' movements, records items and updates the product cost", async () => {
    const id = await buy([
      { variant_id: m, quantity: 3, unit_cost: 350 },
      { variant_id: l, quantity: 4, unit_cost: 350 },
      { variant_id: m, quantity: 1, unit_cost: 350 },
    ]);
    const stock = await db.query<{ stock: number }>("select stock from variants order by size desc");
    expect(stock.rows.map((r) => r.stock)).toEqual([9, 4]); // M 5+3+1, L 0+4
    const p = await db.query("select supplier_id, user_id, total from purchases where id = $1", [id]);
    expect(p.rows).toEqual([{ supplier_id: supplier, user_id: OWNER, total: 8 * 350 }]);
    const mv = await db.query("select reason, delta, purchase_id, user_id from stock_movements order by delta");
    expect(mv.rows).toHaveLength(3);
    expect(mv.rows.every((r) => (r as { reason: string }).reason === "compra")).toBe(true);
    const items = await db.query("select product_name, size, quantity from purchase_items order by quantity");
    expect(items.rows).toEqual([
      { product_name: "Jean", size: "M", quantity: 1 },
      { product_name: "Jean", size: "M", quantity: 3 },
      { product_name: "Jean", size: "L", quantity: 4 },
    ]);
    const cost = await db.query("select cost from products");
    expect(cost.rows).toEqual([{ cost: 350 }]);
  });

  it("changes nothing when a line is invalid", async () => {
    await expect(buy([{ variant_id: m, quantity: 2, unit_cost: 350 }, { variant_id: l, quantity: 0, unit_cost: 350 }])).rejects.toThrow(/ITEM_INVALIDO/);
    await expect(buy([])).rejects.toThrow(/COMPRA_VACIA/);
    await expect(buy([{ variant_id: m, quantity: 1, unit_cost: 1 }], "00000000-0000-0000-0000-000000000000")).rejects.toThrow(/PROVEEDOR_INEXISTENTE/);
    const r = await db.query("select (select count(*)::int from purchases) as p, (select stock from variants where id = $1) as s", [m]);
    expect(r.rows).toEqual([{ p: 0, s: 5 }]);
  });

  it("is not reachable from the store", async () => {
    await expect(asUser(db, null, (tx) => tx.query("select * from suppliers"))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, null, (tx) => tx.query("select register_purchase($1, '[]', null, $2, $3)", [supplier, OWNER, branch]))).rejects.toThrow(/permission denied/);
  });
});
