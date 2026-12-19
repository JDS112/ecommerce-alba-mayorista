import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, seedBranchStock } from "./harness";

let db: PGlite;
let variant: string; // stock 20, retail 10000
let branch: string;
const SELLER = "11111111-1111-4111-8111-111111111111";

beforeEach(async () => {
  db = await createDb();
  const p = await db.query<{ id: string }>("insert into products (name, slug, price_retail, price_wholesale) values ('Vestido', 'vestido', 10000, 7000) returning id");
  await db.query("insert into auth.users (id, email) values ($1, 'lucia@alba.test')", [SELLER]);
  await db.query("insert into admins (user_id, name, role) values ($1, 'Lucía', 'vendedor')", [SELLER]);
  variant = (await db.query<{ id: string }>("insert into variants (product_id, color, size, stock) values ($1, 'Negro', 'M', 20) returning id", [p.rows[0].id])).rows[0].id;
  branch = await seedBranchStock(db);
});

function sale(kind: string, value: number, quantity = 2, seller: string | null = SELLER) {
  return asService(db, (tx) =>
    tx.query<{ r: { order_id: string; subtotal: number; discount: number; total: number } }>(
      "select place_local_sale($1::jsonb, null, null, 'minorista', 'efectivo', $2, $3, $4, $5) as r",
      [JSON.stringify([{ variant_id: variant, quantity }]), kind, value, seller, branch],
    ),
  ).then((res) => res.rows[0].r);
}

const order = async () => (await db.query<{ subtotal: number; discount: number; total: number }>("select subtotal, discount, total from orders")).rows[0];
const stock = async () => (await db.query<{ stock: number }>("select stock from variants where id = $1", [variant])).rows[0].stock;

describe("place_local_sale", () => {
  it("applies a percentage discount and keeps the total in the order", async () => {
    const r = await sale("porcentaje", 15);
    expect(r).toMatchObject({ subtotal: 20000, discount: 3000, total: 17000 });
    expect(await order()).toEqual({ subtotal: 20000, discount: 3000, total: 17000 });
    expect(await stock()).toBe(18);
  });

  it("applies a fixed amount, and none at all", async () => {
    expect((await sale("monto", 2500)).total).toBe(17500);
    expect((await sale("ninguno", 0)).discount).toBe(0);
  });

  it("rejects a discount above the ticket without touching stock", async () => {
    await expect(sale("monto", 20001)).rejects.toThrow("DESCUENTO_INVALIDO");
    await expect(sale("porcentaje", 120)).rejects.toThrow("DESCUENTO_INVALIDO");
    await expect(sale("raro", 1)).rejects.toThrow("DESCUENTO_INVALIDO");
    expect(await stock()).toBe(20);
    expect(await db.query("select 1 from orders")).toMatchObject({ rows: [] });
  });

  it("records who sold it, and refuses unknown or inactive sellers", async () => {
    await sale("ninguno", 0);
    expect((await db.query("select seller_id from orders")).rows).toEqual([{ seller_id: SELLER }]);
    await expect(sale("ninguno", 0, 1, null)).rejects.toThrow("VENDEDOR_INVALIDO");
    await db.query("update admins set active = false");
    await expect(sale("ninguno", 0)).rejects.toThrow("VENDEDOR_INVALIDO");
    expect(await stock()).toBe(18);
  });

  it("a paid sale can't get a later shipping cost (it would leave the customer owing)", async () => {
    await sale("monto", 1000);
    await expect(db.query("update orders set shipping_cost = 500")).rejects.toThrow("PEDIDO_IMPAGO");
    expect((await order()).total).toBe(19000);
  });
});
