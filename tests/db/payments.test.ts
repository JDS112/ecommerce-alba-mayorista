import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, asUser, seedBranchStock } from "./harness";

let db: PGlite;
let variant: string; // retail 10000
let customer: string;
let branch: string;
const SELLER = "11111111-1111-4111-8111-111111111111";

beforeEach(async () => {
  db = await createDb();
  const p = await db.query<{ id: string }>("insert into products (name, slug, price_retail, price_wholesale) values ('Vestido', 'vestido', 10000, 7000) returning id");
  await db.query("insert into auth.users (id) values ($1)", [SELLER]);
  await db.query("insert into admins (user_id, name, role) values ($1, 'Lucía', 'vendedor')", [SELLER]);
  variant = (await db.query<{ id: string }>("insert into variants (product_id, color, size, stock) values ($1, 'Negro', 'M', 20) returning id", [p.rows[0].id])).rows[0].id;
  customer = (await db.query<{ id: string }>("insert into customers (name, phone) values ('Revendedora', '1100000001') returning id")).rows[0].id;
  branch = await seedBranchStock(db);
});

const sale = (method: string, withCustomer = true) =>
  asService(db, (tx) =>
    tx.query<{ r: { order_id: string; total: number } }>("select place_local_sale($1::jsonb, $2::jsonb, null, 'minorista', $3, 'ninguno', 0, $4, $5) as r", [
      JSON.stringify([{ variant_id: variant, quantity: 1 }]),
      withCustomer ? JSON.stringify({ id: customer }) : null,
      method,
      SELLER,
      branch,
    ]),
  ).then((r) => r.rows[0].r);

const pay = (orderId: string | null, amount: number, customerId: string | null = null) =>
  asService(db, (tx) => tx.query("select register_payment($1, $2, $3, 'transferencia', null, $4)", [orderId, customerId, amount, SELLER]));

const paid = async (orderId: string) =>
  (await db.query<{ n: number }>("select coalesce(sum(amount), 0)::int as n from payments where order_id = $1", [orderId])).rows[0].n;

describe("cuenta corriente", () => {
  it("a counter sale is always paid in full: no selling on account", async () => {
    const cash = await sale("efectivo", false);
    expect(await paid(cash.order_id)).toBe(10000);
    const transfer = await sale("transferencia");
    expect((await db.query("select customer_id, amount from payments where order_id = $1", [transfer.order_id])).rows).toEqual([{ customer_id: customer, amount: 10000 }]);
    await expect(sale("cuenta_corriente")).rejects.toThrow("MEDIO_INVALIDO");
    await expect(sale("tarjeta")).rejects.toThrow("MEDIO_INVALIDO");
  });

  it("partial payments add up and mark a confirmed order as paid when covered", async () => {
    const id = (await db.query<{ id: string }>("insert into orders (origin, status, customer_id, price_type, subtotal) values ('web', 'confirmado', $1, 'mayorista', 9000) returning id", [customer])).rows[0].id;
    await pay(id, 4000);
    expect((await db.query("select status from orders where id = $1", [id])).rows).toEqual([{ status: "confirmado" }]);
    await pay(id, 5000);
    expect((await db.query("select status from orders where id = $1", [id])).rows).toEqual([{ status: "pagado" }]);
    const c = await db.query("select customer_id from payments where order_id = $1", [id]);
    expect(c.rows).toEqual([{ customer_id: customer }, { customer_id: customer }]);
  });

  it("takes payments on account, and refuses bad ones", async () => {
    await pay(null, 3000, customer);
    expect((await db.query("select order_id, amount from payments")).rows).toEqual([{ order_id: null, amount: 3000 }]);
    await expect(pay(null, 0, customer)).rejects.toThrow("MONTO_INVALIDO");
    await expect(asService(db, (tx) => tx.query("select register_payment(null, $1, 100, 'tarjeta', null, $2)", [customer, SELLER]))).rejects.toThrow("MEDIO_INVALIDO");
    await expect(pay(null, 10, "00000000-0000-0000-0000-000000000000")).rejects.toThrow("CLIENTE_INEXISTENTE");
    const cancelled = (await db.query<{ id: string }>("insert into orders (origin, status, customer_id, price_type, subtotal) values ('web', 'cancelado', $1, 'minorista', 100) returning id", [customer])).rows[0].id;
    await expect(pay(cancelled, 100)).rejects.toThrow("PEDIDO_CANCELADO");
  });

  it("is not readable from the store", async () => {
    await expect(asUser(db, null, (tx) => tx.query("select * from payments"))).rejects.toThrow(/permission denied/);
  });
});
