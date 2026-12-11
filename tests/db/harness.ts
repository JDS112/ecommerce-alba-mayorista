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
-- Supabase grants everything on public to these roles by default; RLS and explicit revokes do the protecting.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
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
