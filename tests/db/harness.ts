import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Minimal stand-ins for what Supabase provides (auth schema, roles, storage) so migrations run offline.
const SUPABASE_STUB = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public to anon, authenticated, service_role;
-- New Supabase projects no longer auto-grant table access to these roles; migrations must grant explicitly.
`;

const MIGRATIONS = path.resolve(import.meta.dirname, "../../supabase/migrations");

let template: Promise<PGlite> | undefined;

async function buildTemplate(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(path.join(MIGRATIONS, f), "utf8"));
  }
  return db;
}

/** Fresh database with all migrations applied; built once per test file, then cloned. */
export async function createDb(): Promise<PGlite> {
  template ??= buildTemplate();
  return (await template).clone() as Promise<PGlite>;
}

/** Runs fn as Supabase would for a request: role anon (userId null) or authenticated with that uid. */
export async function asUser<T>(db: PGlite, userId: string | null, fn: (tx: Pick<PGlite, "query">) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    return fn(tx);
  });
}

/** Runs fn as the service_role (what server actions use). */
export async function asService<T>(db: PGlite, fn: (tx: Pick<PGlite, "query">) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return fn(tx);
  });
}

/** Puts every variant's current stock in the "Principal" branch (0015) and returns that branch's id. */
export async function seedBranchStock(db: Pick<PGlite, "query">): Promise<string> {
  const { rows } = await db.query<{ id: string }>("select id from branches where name = 'Principal'");
  await db.query("insert into branch_stock (branch_id, variant_id, stock) select $1, id, stock from variants on conflict (branch_id, variant_id) do update set stock = excluded.stock", [rows[0].id]);
  return rows[0].id;
}
