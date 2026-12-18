import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createDb, asService, asUser } from "./harness";

let db: PGlite;
const OWNER = "00000000-0000-0000-0000-0000000000a1";
const SELLER = "00000000-0000-0000-0000-0000000000a2";
const BUYER = "00000000-0000-0000-0000-0000000000b1";
const BUYER2 = "00000000-0000-0000-0000-0000000000b2";

async function customer(fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  const { rows } = await db.query<{ id: string }>(
    `insert into customers (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
    Object.values(fields),
  );
  return rows[0].id;
}

async function order(customerId: string, total = 1000) {
  const { rows } = await db.query<{ id: string }>(
    "insert into orders (origin, status, customer_id, price_type, subtotal) values ('web', 'confirmado', $1, 'minorista', $2) returning id",
    [customerId, total],
  );
  return rows[0].id;
}

function merge(from: string, into: string, user = OWNER) {
  return asService(db, (tx) => tx.query("select merge_customers($1, $2, $3)", [from, into, user]));
}

beforeEach(async () => {
  db = await createDb();
  await db.query("insert into auth.users (id, email) values ($1, 'duena@x.com'), ($2, 'vende@x.com'), ($3, 'ana@x.com'), ($4, 'bea@x.com')", [
    OWNER,
    SELLER,
    BUYER,
    BUYER2,
  ]);
  await db.query("insert into admins (user_id, role) values ($1, 'duena'), ($2, 'vendedor')", [OWNER, SELLER]);
});

describe("merge_customers", () => {
  it("moves orders and payments and deletes the duplicate", async () => {
    const guest = await customer({ name: "Ana", phone: "5491123456789", city: "CABA", type: "mayorista", notes: "Paga en efectivo" });
    const account = await customer({ auth_user_id: BUYER, name: "Ana Pérez", phone: "5491123456789", email: "ana@x.com", notes: "Revende en Lanús" });
    const o = await order(guest);
    await db.query("insert into payments (customer_id, order_id, amount, method) values ($1, $2, 500, 'efectivo')", [guest, o]);

    await merge(guest, account);

    const { rows } = await db.query("select id, auth_user_id, name, city, email, type, notes from customers");
    expect(rows).toEqual([
      { id: account, auth_user_id: BUYER, name: "Ana Pérez", city: "CABA", email: "ana@x.com", type: "mayorista", notes: "Revende en Lanús\nPaga en efectivo" },
    ]);
    expect((await db.query("select customer_id from orders")).rows).toEqual([{ customer_id: account }]);
    expect((await db.query("select customer_id from payments")).rows).toEqual([{ customer_id: account }]);
  });

  it("merging the account into the guest keeps the account and its data", async () => {
    const guest = await customer({ name: "Ana", phone: "5491123456789", city: "CABA" });
    const account = await customer({ auth_user_id: BUYER, name: "Ana Pérez", phone: "5491199998888", city: null });
    await order(account);

    await merge(account, guest);

    const { rows } = await db.query("select id, auth_user_id, name, phone, city from customers");
    expect(rows).toEqual([{ id: guest, auth_user_id: BUYER, name: "Ana Pérez", phone: "5491199998888", city: "CABA" }]);
    // The buyer still sees her orders through RLS after the merge.
    const mine = await asUser(db, BUYER, (tx) => tx.query("select id from orders"));
    expect(mine.rows).toHaveLength(1);
  });

  it("refuses two accounts, the same customer, missing ones and non-owners", async () => {
    const a = await customer({ auth_user_id: BUYER, name: "Ana", phone: "5491123456789" });
    const b = await customer({ auth_user_id: BUYER2, name: "Bea", phone: "5491123456789" });
    await expect(merge(a, b)).rejects.toThrow("AMBOS_CON_CUENTA");
    await expect(merge(a, a)).rejects.toThrow("MISMO_CLIENTE");
    await expect(merge(a, "00000000-0000-0000-0000-000000000999")).rejects.toThrow("CLIENTE_INEXISTENTE");
    const g = await customer({ name: "Ana", phone: "5491111111111" });
    await expect(merge(g, a, SELLER)).rejects.toThrow("USUARIO_INVALIDO");
    expect((await db.query("select count(*)::int as n from customers")).rows[0]).toEqual({ n: 3 });
  });

  it("is not callable from the browser", async () => {
    const a = await customer({ name: "Ana", phone: "5491123456789" });
    const b = await customer({ auth_user_id: BUYER, name: "Ana", phone: "5491123456789" });
    await expect(asUser(db, BUYER, (tx) => tx.query("select merge_customers($1, $2, $3)", [a, b, OWNER]))).rejects.toThrow(/permission denied/);
  });
});
