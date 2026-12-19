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

describe("cobros: nadie queda debiendo", () => {
  it("a counter sale is always paid in full: no selling on account", async () => {
    const cash = await sale("efectivo", false);
    expect(await paid(cash.order_id)).toBe(10000);
    const transfer = await sale("transferencia");
    expect((await db.query("select customer_id, amount from payments where order_id = $1", [transfer.order_id])).rows).toEqual([{ customer_id: customer, amount: 10000 }]);
    await expect(sale("cuenta_corriente")).rejects.toThrow("MEDIO_INVALIDO");
    await expect(sale("tarjeta")).rejects.toThrow("MEDIO_INVALIDO");
  });

  const webOrder = async (status = "confirmado", subtotal = 9000) =>
    (await db.query<{ id: string }>("insert into orders (origin, status, customer_id, price_type, subtotal) values ('web', $1, $2, 'mayorista', $3) returning id", [status, customer, subtotal])).rows[0].id;
  const statusOf = async (id: string) => (await db.query<{ status: string }>("select status from orders where id = $1", [id])).rows[0].status;
  const setStatus = (id: string, s: string) => asService(db, (tx) => tx.query("update orders set status = $2 where id = $1", [id, s]));

  it("an order is paid in one payment of its full total, which marks it paid", async () => {
    const id = await webOrder();
    await expect(pay(id, 4000)).rejects.toThrow("MONTO_INCOMPLETO");
    await expect(pay(id, 9001)).rejects.toThrow("MONTO_INCOMPLETO");
    expect(await paid(id)).toBe(0);
    await pay(id, 9000);
    expect(await statusOf(id)).toBe("pagado");
    expect((await db.query("select customer_id from payments where order_id = $1", [id])).rows).toEqual([{ customer_id: customer }]);
    await expect(pay(id, 1)).rejects.toThrow("PEDIDO_PAGADO");
  });

  it("refuses payments on account and bad ones", async () => {
    await expect(pay(null, 3000, customer)).rejects.toThrow("PEDIDO_REQUERIDO");
    const id = await webOrder();
    await expect(asService(db, (tx) => tx.query("select register_payment($1, null, 9000, 'tarjeta', null, $2)", [id, SELLER]))).rejects.toThrow("MEDIO_INVALIDO");
    await expect(pay("00000000-0000-0000-0000-000000000000", 10)).rejects.toThrow("PEDIDO_INEXISTENTE");
    await expect(pay(await webOrder("cancelado", 100), 100)).rejects.toThrow("PEDIDO_CANCELADO");
    expect((await db.query("select count(*)::int as n from payments")).rows).toEqual([{ n: 0 }]);
  });

  it("a web order can be confirmed unpaid, but not marked paid, sent or delivered", async () => {
    const id = await webOrder("nuevo");
    await setStatus(id, "confirmado");
    for (const s of ["pagado", "enviado", "entregado"]) await expect(setStatus(id, s)).rejects.toThrow("PEDIDO_IMPAGO");
    await pay(id, 9000);
    await setStatus(id, "enviado");
    await setStatus(id, "entregado");
    expect(await statusOf(id)).toBe("entregado");
  });

  it("shipping can't raise the total of a paid order", async () => {
    const id = await webOrder();
    await asService(db, (tx) => tx.query("update orders set shipping_cost = 500 where id = $1", [id])); // unpaid: fine
    await pay(id, 9500);
    await expect(asService(db, (tx) => tx.query("update orders set shipping_cost = 900 where id = $1", [id]))).rejects.toThrow("PEDIDO_IMPAGO");
  });

  it("deleting a payment reopens a paid order, and is refused once it was sent", async () => {
    const id = await webOrder();
    await pay(id, 9000);
    await asService(db, (tx) => tx.query("delete from payments where order_id = $1", [id]));
    expect(await statusOf(id)).toBe("confirmado");
    await pay(id, 9000);
    await setStatus(id, "enviado");
    await expect(asService(db, (tx) => tx.query("delete from payments where order_id = $1", [id]))).rejects.toThrow("PAGO_DE_PEDIDO_ENTREGADO");
    expect(await paid(id)).toBe(9000);
  });

  it("cancelling a counter sale voids its payment, so the customer is not left with credit", async () => {
    const s = await sale("efectivo");
    const other = await sale("transferencia"); // same customer, untouched
    await asService(db, (tx) => tx.query("select cancel_order($1)", [s.order_id]));
    expect(await paid(s.order_id)).toBe(0);
    expect(await paid(other.order_id)).toBe(10000);
    expect(await statusOf(s.order_id)).toBe("cancelado");
  });

  it("cancelling a paid web order, even a delivered one, voids its payment too", async () => {
    const id = await webOrder();
    await pay(id, 9000);
    await setStatus(id, "entregado");
    await asService(db, (tx) => tx.query("select cancel_order($1)", [id]));
    expect(await paid(id)).toBe(0);
    expect(await statusOf(id)).toBe("cancelado");
  });

  it("is not readable from the store", async () => {
    await expect(asUser(db, null, (tx) => tx.query("select * from payments"))).rejects.toThrow(/permission denied/);
  });
});
