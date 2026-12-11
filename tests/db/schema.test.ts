import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb } from "./harness";

let db: PGlite;
beforeEach(async () => {
  db = await createDb();
});

async function product() {
  const { rows } = await db.query<{ id: string }>(
    "insert into products (name, slug, price_retail, price_wholesale) values ('Remera', 'remera', 10000, 7000) returning id",
  );
  return rows[0].id;
}

describe("schema", () => {
  it("settings has one row with wholesale_min_qty 12", async () => {
    const { rows } = await db.query<{ wholesale_min_qty: number }>("select wholesale_min_qty from settings");
    expect(rows).toEqual([{ wholesale_min_qty: 12 }]);
  });

  it("variant stock cannot go negative", async () => {
    const p = await product();
    await db.query("insert into variants (product_id, color, size, stock) values ($1, 'Negro', 'M', 1)", [p]);
    await expect(db.query("update variants set stock = -1")).rejects.toThrow();
  });

  it("duplicate color+size on same product fails", async () => {
    const p = await product();
    await db.query("insert into variants (product_id, color, size) values ($1, 'Negro', 'M')", [p]);
    await expect(
      db.query("insert into variants (product_id, color, size) values ($1, 'Negro', 'M')", [p]),
    ).rejects.toThrow();
  });

  it("two guests cannot share a phone but a registered customer can reuse it", async () => {
    await db.query("insert into customers (name, phone) values ('Ana', '1123456789')");
    await expect(db.query("insert into customers (name, phone) values ('Otra', '1123456789')")).rejects.toThrow();
    const uid = "00000000-0000-0000-0000-000000000001";
    await db.query("insert into auth.users (id, email) values ($1, 'a@a.com')", [uid]);
    await db.query("insert into customers (name, phone, auth_user_id) values ('Ana', '1123456789', $1)", [uid]);
    const { rows } = await db.query("select * from customers");
    expect(rows).toHaveLength(2);
  });
});

describe("seed", () => {
  it("loads 6 products with 48 variants and at least one out of stock", async () => {
    const { readFileSync } = await import("node:fs");
    await db.exec(readFileSync("supabase/seed.sql", "utf8"));
    const { rows } = await db.query<{ p: number; v: number; zero: number }>(
      "select (select count(*)::int from products) p, (select count(*)::int from variants) v, (select count(*)::int from variants where stock = 0) zero",
    );
    expect(rows[0].p).toBe(6);
    expect(rows[0].v).toBe(48);
    expect(rows[0].zero).toBeGreaterThan(0);
  });
});
