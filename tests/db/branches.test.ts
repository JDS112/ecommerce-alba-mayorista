import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, seedBranchStock } from "./harness";

let db: PGlite;
let v: string;
let centro: string; // "Principal", 5 units
let norte: string; // 0 units
const SELLER = "11111111-1111-4111-8111-111111111111";

beforeEach(async () => {
  db = await createDb();
  const p = await db.query<{ id: string }>("insert into products (name, slug, price_retail, price_wholesale) values ('Vestido', 'vestido', 10000, 7000) returning id");
  v = (await db.query<{ id: string }>("insert into variants (product_id, color, size, stock) values ($1, 'Negro', 'M', 5) returning id", [p.rows[0].id])).rows[0].id;
  centro = await seedBranchStock(db);
  norte = (await db.query<{ id: string }>("insert into branches (name) values ('Norte') returning id")).rows[0].id;
  await db.query("insert into auth.users (id) values ($1)", [SELLER]);
  await db.query("insert into admins (user_id, name, role) values ($1, 'Lucía', 'vendedor')", [SELLER]);
});

const svc = (sql: string, params: unknown[]) => asService(db, (tx) => tx.query(sql, params));
const at = async (branch: string) => (await db.query<{ stock: number }>("select coalesce((select stock from branch_stock where branch_id = $1 and variant_id = $2), 0) as stock", [branch, v])).rows[0].stock;
const available = async () => (await db.query<{ stock: number }>("select stock from variants where id = $1", [v])).rows[0].stock;
const sale = (branch: string, quantity = 1) =>
  svc("select place_local_sale($1::jsonb, null, null, 'minorista', 'efectivo', 'ninguno', 0, $2, $3) as r", [JSON.stringify([{ variant_id: v, quantity }]), SELLER, branch]).then(
    (r) => (r.rows[0] as { r: { order_id: string } }).r.order_id,
  );
const webOrder = (quantity: number) =>
  svc("select place_order('web', $1::jsonb, $2::jsonb, 'retiro', null, null, null, null) as r", [
    JSON.stringify([{ variant_id: v, quantity }]),
    JSON.stringify({ name: "Ana", phone: "1123456789", city: "CABA" }),
  ]).then((r) => (r.rows[0] as { r: { order_id: string } }).r.order_id);
const item = async (orderId: string) => (await db.query<{ id: string }>("select id from order_items where order_id = $1", [orderId])).rows[0].id;

describe("sucursales", () => {
  it("a counter sale takes from its branch and records it", async () => {
    await expect(sale(norte)).rejects.toThrow("SIN_STOCK");
    expect(await available()).toBe(5);
    const id = await sale(centro, 2);
    expect([await at(centro), await available()]).toEqual([3, 3]);
    const o = await db.query("select o.branch_id, i.branch_id as item_branch from orders o join order_items i on i.order_id = o.id where o.id = $1", [id]);
    expect(o.rows).toEqual([{ branch_id: centro, item_branch: centro }]);
  });

  it("a web order reserves; assigning takes it from a branch; cancelling returns it there", async () => {
    const id = await webOrder(2);
    expect([await at(centro), await available()]).toEqual([5, 3]); // reserved, still on the shelf
    await expect(svc("select assign_order_items($1, $2::jsonb, $3)", [id, JSON.stringify([{ item_id: await item(id), branch_id: norte }]), SELLER])).rejects.toThrow("STOCK_SUCURSAL");
    await svc("select assign_order_items($1, $2::jsonb, $3)", [id, JSON.stringify([{ item_id: await item(id), branch_id: centro }]), SELLER]);
    expect([await at(centro), await available()]).toEqual([3, 3]);
    await svc("select cancel_order($1)", [id]);
    expect([await at(centro), await available()]).toEqual([5, 5]);
  });

  it("cancelling an unassigned web order only frees the reservation", async () => {
    const id = await webOrder(2);
    await svc("select cancel_order($1)", [id]);
    expect([await at(centro), await available()]).toEqual([5, 5]);
  });

  it("transfers between branches without changing what is for sale", async () => {
    await svc("select transfer_stock($1, $2, $3, 2, $4)", [v, centro, norte, SELLER]);
    expect([await at(centro), await at(norte), await available()]).toEqual([3, 2, 5]);
    await expect(svc("select transfer_stock($1, $2, $3, 9, $4)", [v, centro, norte, SELLER])).rejects.toThrow("STOCK_SUCURSAL");
    const mv = await db.query("select delta, reason from stock_movements order by delta");
    expect(mv.rows).toEqual([{ delta: -2, reason: "traspaso" }, { delta: 2, reason: "traspaso" }]);
  });

  it("an adjustment can't eat units reserved by web orders", async () => {
    await webOrder(3); // 5 on the shelf, 2 for sale
    await expect(svc("select adjust_stock($1, -4, 'Falla', $2, $3)", [v, SELLER, centro])).rejects.toThrow("STOCK_RESERVADO");
    await svc("select adjust_stock($1, -2, 'Falla', $2, $3)", [v, SELLER, centro]);
    expect([await at(centro), await available()]).toEqual([3, 0]);
  });

  it("an inactive branch can't sell", async () => {
    await db.query("update branches set active = false where id = $1", [centro]);
    await expect(sale(centro)).rejects.toThrow("SUCURSAL_INVALIDA");
  });
});
