import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, asUser } from "./harness";

let db: PGlite;
let v1: string;
const U1 = "00000000-0000-0000-0000-0000000000a1";
const U2 = "00000000-0000-0000-0000-0000000000a2";

async function order(authUserId: string | null, phone: string) {
  await asService(db, (tx) =>
    tx.query("select place_order('web', $1::jsonb, $2::jsonb, 'retiro', null, null, null, $3)", [
      JSON.stringify([{ variant_id: v1, quantity: 1 }]),
      JSON.stringify({ name: "X", phone, city: "CABA" }),
      authUserId,
    ]),
  );
}

beforeEach(async () => {
  db = await createDb();
  await db.query(`insert into products (name, slug, price_retail, price_wholesale, active) values
    ('Activo', 'activo', 100, 80, true), ('Oculto', 'oculto', 100, 80, false)`);
  const { rows } = await db.query<{ id: string }>(
    "insert into variants (product_id, color, size, stock) select id, 'Negro', 'M', 10 from products order by slug returning id",
  );
  v1 = rows[0].id; // 'activo' sorts first
  await db.query("insert into auth.users (id) values ($1), ($2)", [U1, U2]);
});

describe("rls", () => {
  it("anon sees only active products", async () => {
    const r = await asUser(db, null, (tx) => tx.query<{ slug: string }>("select slug from products"));
    expect(r.rows.map((x) => x.slug)).toEqual(["activo"]);
    const v = await asUser(db, null, (tx) => tx.query("select id from variants"));
    expect(v.rows).toHaveLength(1);
    const s = await asUser(db, null, (tx) => tx.query("select wholesale_min_qty from settings"));
    expect(s.rows).toHaveLength(1);
  });

  it("anon cannot read orders or customers", async () => {
    await order(null, "1100000001");
    for (const t of ["orders", "order_items", "customers", "stock_movements", "admins"]) {
      // Blocked either by missing grant (permission denied) or by RLS (no rows).
      const rows = await asUser(db, null, (tx) => tx.query(`select * from ${t}`)).then((r) => r.rows, (e: Error) => {
        expect(e.message, t).toMatch(/permission denied/);
        return [];
      });
      expect(rows, t).toHaveLength(0);
    }
  });

  it("user reads only own orders", async () => {
    await order(U1, "1100000001");
    await order(U2, "1100000002");
    await order(null, "1100000001");
    const o = await asUser(db, U1, (tx) => tx.query("select id from orders"));
    expect(o.rows).toHaveLength(1);
    const i = await asUser(db, U1, (tx) => tx.query("select id from order_items"));
    expect(i.rows).toHaveLength(1);
    const c = await asUser(db, U1, (tx) => tx.query<{ auth_user_id: string }>("select auth_user_id from customers"));
    expect(c.rows).toEqual([{ auth_user_id: U1 }]);
  });

  it("user can update own name but not own customer type", async () => {
    await order(U1, "1100000001");
    await asUser(db, U1, (tx) => tx.query("update customers set name = 'Nuevo'"));
    const r = await db.query<{ name: string }>("select name from customers where auth_user_id = $1", [U1]);
    expect(r.rows[0].name).toBe("Nuevo");
    await expect(asUser(db, U1, (tx) => tx.query("update customers set type = 'mayorista'"))).rejects.toThrow(/permission denied/);
  });

  it("anon cannot insert orders or change stock", async () => {
    await expect(
      asUser(db, null, (tx) =>
        tx.query("insert into orders (origin, status, price_type, subtotal) values ('web', 'nuevo', 'mayorista', 1)"),
      ),
    ).rejects.toThrow();
    await asUser(db, null, (tx) => tx.query("update variants set stock = 999")).catch((e: Error) => expect(e.message).toMatch(/permission denied/));
    const r = await db.query<{ stock: number }>("select stock from variants where id = $1", [v1]);
    expect(r.rows[0].stock).toBe(10);
  });


  it("cost stays hidden from the store and is copied into each sale", async () => {
    await db.query("update products set cost = 40");
    await expect(asUser(db, null, (tx) => tx.query("select cost from products"))).rejects.toThrow(/permission denied/);
    await order(U1, "1100000001");
    await expect(asUser(db, U1, (tx) => tx.query("select unit_cost from order_items"))).rejects.toThrow(/permission denied/);
    await db.query("update products set cost = 99");
    const r = await db.query<{ unit_cost: number }>("select unit_cost from order_items");
    expect(r.rows).toEqual([{ unit_cost: 40 }]);
  });
  it("user cannot make themselves admin", async () => {
    await expect(asUser(db, U1, (tx) => tx.query("insert into admins values ($1)", [U1]))).rejects.toThrow();
  });

  it("products bucket exists and is public", async () => {
    const r = await db.query("select public from storage.buckets where id = 'products'");
    expect(r.rows).toEqual([{ public: true }]);
  });
});

describe("grants (projects without default privileges)", () => {
  it("service_role can read and write every table", async () => {
    for (const t of ["categories", "products", "variants", "customers", "orders", "order_items", "stock_movements", "admins", "settings"]) {
      await expect(asService(db, (tx) => tx.query(`select * from ${t} limit 1`)), t).resolves.toBeDefined();
    }
    await asService(db, (tx) => tx.query("update settings set wholesale_min_qty = 6"));
    const r = await db.query<{ wholesale_min_qty: number }>("select wholesale_min_qty from settings");
    expect(r.rows[0].wholesale_min_qty).toBe(6);
  });

  it("anon can read the catalog", async () => {
    const r = await asUser(db, null, (tx) => tx.query("select p.slug, v.stock from products p join variants v on v.product_id = p.id"));
    expect(r.rows).toHaveLength(1);
  });
});
