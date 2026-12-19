import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, asUser, seedBranchStock } from "./harness";

let db: PGlite;
let productId: string;
let v1: string; // stock 20
let v2: string; // stock 20

const GUEST = { name: "Ana", phone: "11 2345-6789", city: "CABA" };

type OrderArgs = {
  origin?: "web" | "local";
  items: { variant_id: string; quantity: unknown }[];
  customer?: Record<string, unknown> | null;
  priceType?: string | null;
  payment?: string | null;
  authUserId?: string | null;
};

function callPlaceOrder(q: Pick<PGlite, "query">, a: OrderArgs) {
  return q.query<{ r: { order_id: string; number: number; price_type: string; subtotal: number } }>(
    "select place_order($1, $2::jsonb, $3::jsonb, $4, $5, $6, $7, $8) as r",
    [
      a.origin ?? "web",
      JSON.stringify(a.items),
      a.customer === undefined ? JSON.stringify(GUEST) : a.customer === null ? null : JSON.stringify(a.customer),
      a.origin === "local" ? null : "retiro",
      null,
      a.priceType ?? null,
      a.payment ?? null,
      a.authUserId ?? null,
    ],
  );
}

async function placeOrder(a: OrderArgs) {
  const { rows } = await asService(db, (tx) => callPlaceOrder(tx, a));
  return rows[0].r;
}

async function stock(id: string) {
  const { rows } = await db.query<{ stock: number }>("select stock from variants where id = $1", [id]);
  return rows[0].stock;
}

async function count(table: string) {
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from ${table}`);
  return rows[0].n;
}

beforeEach(async () => {
  db = await createDb();
  productId = (
    await db.query<{ id: string }>(
      "insert into products (name, slug, price_retail, price_wholesale) values ('Remera Básica', 'remera', 10000, 7000) returning id",
    )
  ).rows[0].id;
  const { rows } = await db.query<{ id: string }>(
    "insert into variants (product_id, color, size, stock) values ($1, 'Negro', 'M', 20), ($1, 'Blanco', 'L', 20) returning id",
    [productId],
  );
  [v1, v2] = rows.map((r) => r.id);
});

describe("place_order", () => {
  it("web order under minimum uses retail", async () => {
    const r = await placeOrder({ items: [{ variant_id: v1, quantity: 11 }] });
    expect(r.price_type).toBe("minorista");
    expect(r.subtotal).toBe(110000);
    expect(r.number).toBe(1001);
    expect(await stock(v1)).toBe(9);
    const { rows } = await db.query("select delta, reason from stock_movements");
    expect(rows).toEqual([{ delta: -11, reason: "pedido" }]);
    const items = await db.query("select product_name, color, size, quantity, unit_price from order_items");
    expect(items.rows).toEqual([{ product_name: "Remera Básica", color: "Negro", size: "M", quantity: 11, unit_price: 10000 }]);
  });

  it("web order at minimum uses wholesale", async () => {
    const r = await placeOrder({
      items: [
        { variant_id: v1, quantity: 7 },
        { variant_id: v2, quantity: 5 },
      ],
    });
    expect(r.price_type).toBe("mayorista");
    expect(r.subtotal).toBe(84000);
    const { rows } = await db.query<{ status: string }>("select status from orders");
    expect(rows[0].status).toBe("nuevo");
  });

  it("merges repeated variant lines", async () => {
    const r = await placeOrder({
      items: [
        { variant_id: v1, quantity: 6 },
        { variant_id: v1, quantity: 6 },
      ],
    });
    expect(r.price_type).toBe("mayorista");
    expect(await stock(v1)).toBe(8);
    expect(await count("order_items")).toBe(1);
  });

  it("rejects out of stock with variant id", async () => {
    await placeOrder({ items: [{ variant_id: v1, quantity: 1 }] }).catch(() => {});
    const before = await count("orders");
    await expect(
      placeOrder({
        items: [
          { variant_id: v2, quantity: 1 },
          { variant_id: v1, quantity: 25 },
        ],
      }),
    ).rejects.toThrow(`SIN_STOCK:${v1}`);
    expect(await stock(v1)).toBe(19);
    expect(await stock(v2)).toBe(20);
    expect(await count("orders")).toBe(before);
  });

  it("second order for last unit fails", async () => {
    await db.query("update variants set stock = 1 where id = $1", [v1]);
    await placeOrder({ items: [{ variant_id: v1, quantity: 1 }] });
    await expect(placeOrder({ items: [{ variant_id: v1, quantity: 1 }], customer: { ...GUEST, phone: "1199998888" } })).rejects.toThrow(
      `SIN_STOCK:${v1}`,
    );
    expect(await stock(v1)).toBe(0);
  });

  it("rejects inactive product", async () => {
    await db.query("update products set active = false");
    await expect(placeOrder({ items: [{ variant_id: v1, quantity: 1 }] })).rejects.toThrow(`PRODUCTO_INACTIVO:${v1}`);
    expect(await stock(v1)).toBe(20);
  });

  it("rejects unknown variant as out of stock", async () => {
    const ghost = "00000000-0000-0000-0000-00000000dead";
    await expect(placeOrder({ items: [{ variant_id: ghost, quantity: 1 }] })).rejects.toThrow(`SIN_STOCK:${ghost}`);
  });

  it("rejects invalid quantities", async () => {
    for (const q of [0, -1, 1.5, 1000, "3"]) {
      await expect(placeOrder({ items: [{ variant_id: v1, quantity: q }] })).rejects.toThrow("CANTIDAD_INVALIDA");
    }
    await expect(placeOrder({ items: [] })).rejects.toThrow("CARRITO_VACIO");
    expect(await stock(v1)).toBe(20);
  });

  it("web order requires customer", async () => {
    await expect(placeOrder({ items: [{ variant_id: v1, quantity: 1 }], customer: null })).rejects.toThrow("CLIENTE_REQUERIDO");
  });

  it("guest with same phone reuses customer without overwriting it", async () => {
    await placeOrder({ items: [{ variant_id: v1, quantity: 1 }], customer: { ...GUEST, phone: "11 2345-6789" } });
    const r = await placeOrder({ items: [{ variant_id: v1, quantity: 1 }], customer: { name: "Otra Persona", phone: "1123456789", city: "Rosario" } });
    const { rows } = await db.query<{ name: string; phone: string; city: string }>("select name, phone, city from customers");
    expect(rows).toEqual([{ name: "Ana", phone: "1123456789", city: "CABA" }]);
    const o = await db.query("select contact_name, contact_phone, contact_city from orders where id = $1", [r.order_id]);
    expect(o.rows).toEqual([{ contact_name: "Otra Persona", contact_phone: "1123456789", contact_city: "Rosario" }]);
  });

  it("local sale with a customer id stores no contact snapshot", async () => {
    const c = await db.query<{ id: string }>("insert into customers (name, phone) values ('Luis', '1155554444') returning id");
    const r = await placeOrder({ origin: "local", items: [{ variant_id: v1, quantity: 1 }], customer: { id: c.rows[0].id }, priceType: "minorista", payment: "efectivo" });
    const o = await db.query("select contact_name, contact_phone, contact_city from orders where id = $1", [r.order_id]);
    expect(o.rows).toEqual([{ contact_name: null, contact_phone: null, contact_city: null }]);
  });

  it("registered user order links to auth user", async () => {
    const uid = "00000000-0000-0000-0000-000000000001";
    await db.query("insert into auth.users (id, email) values ($1, 'ana@x.com')", [uid]);
    await db.query("insert into customers (auth_user_id, name, phone) values ($1, 'Ana', '1123456789')", [uid]);
    const r = await placeOrder({ items: [{ variant_id: v1, quantity: 1 }], authUserId: uid });
    const { rows } = await db.query<{ auth_user_id: string }>(
      "select c.auth_user_id from orders o join customers c on c.id = o.customer_id where o.id = $1",
      [r.order_id],
    );
    expect(rows[0].auth_user_id).toBe(uid);
    expect(await count("customers")).toBe(1);
  });

  it("local sale uses given price type and is delivered", async () => {
    const r = await placeOrder({
      origin: "local",
      items: [{ variant_id: v1, quantity: 2 }],
      customer: null,
      priceType: "mayorista",
      payment: "efectivo",
    });
    expect(r.price_type).toBe("mayorista");
    expect(r.subtotal).toBe(14000);
    const { rows } = await db.query("select status, origin, payment_method, customer_id from orders");
    expect(rows).toEqual([{ status: "entregado", origin: "local", payment_method: "efectivo", customer_id: null }]);
    const mv = await db.query("select reason from stock_movements");
    expect(mv.rows).toEqual([{ reason: "venta_local" }]);
  });

  it("local sale requires price type", async () => {
    await expect(
      placeOrder({ origin: "local", items: [{ variant_id: v1, quantity: 1 }], customer: null, payment: "efectivo" }),
    ).rejects.toThrow();
  });

  it("local sale with existing customer id links it", async () => {
    const c = await db.query<{ id: string }>("insert into customers (name, phone) values ('Luis', '1155554444') returning id");
    const r = await placeOrder({
      origin: "local",
      items: [{ variant_id: v1, quantity: 1 }],
      customer: { id: c.rows[0].id },
      priceType: "minorista",
      payment: "transferencia",
    });
    const { rows } = await db.query<{ customer_id: string }>("select customer_id from orders where id = $1", [r.order_id]);
    expect(rows[0].customer_id).toBe(c.rows[0].id);
    expect(await count("customers")).toBe(1);
  });

  it("anon cannot execute place_order", async () => {
    await expect(asUser(db, null, (tx) => callPlaceOrder(tx, { items: [{ variant_id: v1, quantity: 1 }] }))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("authenticated user cannot execute place_order directly", async () => {
    const uid = "00000000-0000-0000-0000-000000000002";
    await expect(asUser(db, uid, (tx) => callPlaceOrder(tx, { items: [{ variant_id: v1, quantity: 1 }] }))).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("cancel_order", () => {
  it("cancel restores stock and cannot repeat", async () => {
    const r = await placeOrder({ items: [{ variant_id: v1, quantity: 5 }] });
    await asService(db, (tx) => tx.query("select cancel_order($1)", [r.order_id]));
    expect(await stock(v1)).toBe(20);
    const { rows } = await db.query<{ status: string }>("select status from orders");
    expect(rows[0].status).toBe("cancelado");
    const mv = await db.query("select delta, reason from stock_movements order by created_at, delta");
    expect(mv.rows).toContainEqual({ delta: 5, reason: "cancelacion" });
    await expect(asService(db, (tx) => tx.query("select cancel_order($1)", [r.order_id]))).rejects.toThrow("PEDIDO_CANCELADO");
    expect(await stock(v1)).toBe(20);
  });

  it("cancel skips deleted variants", async () => {
    const r = await placeOrder({ items: [{ variant_id: v1, quantity: 5 }] });
    await db.query("delete from variants where id = $1", [v1]);
    await asService(db, (tx) => tx.query("select cancel_order($1)", [r.order_id]));
    const { rows } = await db.query<{ status: string }>("select status from orders");
    expect(rows[0].status).toBe("cancelado");
  });
});

describe("adjust_stock", () => {
  const staffId = "00000000-0000-0000-0000-0000000000a1";
  let branch: string;
  beforeEach(async () => {
    branch = await seedBranchStock(db);
    await db.query("insert into auth.users (id) values ($1) on conflict do nothing", [staffId]);
    await db.query("insert into admins (user_id, name, role) values ($1, 'Lucía', 'vendedor') on conflict do nothing", [staffId]);
  });

  it("adds and records an adjustment with who made it", async () => {
    const { rows } = await asService(db, (tx) =>
      tx.query<{ s: number }>("select adjust_stock($1, $2, $3, $4, $5) as s", [v1, 10, "Ingreso mercadería", staffId, branch]),
    );
    expect(rows[0].s).toBe(30);
    const mv = await db.query("select delta, reason, note, user_id from stock_movements");
    expect(mv.rows).toEqual([{ delta: 10, reason: "ajuste", note: "Ingreso mercadería", user_id: staffId }]);
  });

  it("adjust_stock rejects an unknown or inactive user", async () => {
    await expect(asService(db, (tx) => tx.query("select adjust_stock($1, $2, $3, $4, $5)", [v1, 1, "x", "00000000-0000-0000-0000-0000000000ff", branch]))).rejects.toThrow("USUARIO_INVALIDO");
    await db.query("update admins set active = false where user_id = $1", [staffId]);
    await expect(asService(db, (tx) => tx.query("select adjust_stock($1, $2, $3, $4, $5)", [v1, 1, "x", staffId, branch]))).rejects.toThrow("USUARIO_INVALIDO");
    expect(await stock(v1)).toBe(20);
  });

  it("adjust_stock rejects negative result", async () => {
    await expect(asService(db, (tx) => tx.query("select adjust_stock($1, $2, $3, $4, $5)", [v1, -21, "x", staffId, branch]))).rejects.toThrow("STOCK_NEGATIVO");
    expect(await stock(v1)).toBe(20);
  });
});

describe("security definer functions", () => {
  it("are not callable from the store (0020)", async () => {
    const uid = "00000000-0000-0000-0000-000000000003";
    await db.query("insert into auth.users (id) values ($1)", [uid]);
    for (const fn of ["is_admin()", "orders_require_payment()", "payments_keep_orders_paid()", "set_order_item_cost()"]) {
      await expect(asUser(db, uid, (tx) => tx.query(`select ${fn}`))).rejects.toThrow(/permission denied/);
      await expect(asUser(db, null, (tx) => tx.query(`select ${fn}`))).rejects.toThrow(/permission denied/);
    }
  });
});
