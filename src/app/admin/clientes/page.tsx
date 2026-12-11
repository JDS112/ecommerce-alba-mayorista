import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/format";
import { inputClass } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Clientes" };

type Row = {
  id: string;
  name: string;
  phone: string;
  city: string | null;
  type: string;
  auth_user_id: string | null;
  orders: { status: string; subtotal: number; shipping_cost: number }[];
};

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const { data } = await supabaseAdmin()
    .from("customers")
    .select("id, name, phone, city, type, auth_user_id, orders(status, subtotal, shipping_cost)")
    .order("created_at", { ascending: false });
  // shortcut: in-memory search over up to 1000 customers (Supabase row cap); move to SQL when the list grows.
  const digits = q.replace(/\D/g, "");
  const rows = ((data ?? []) as unknown as Row[]).filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.includes(digits)));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Clientes</h1>
      <form action="/admin/clientes" className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o teléfono" aria-label="Buscar" className={`${inputClass} max-w-xs`} />
        <button className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white">Buscar</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="p-3">Nombre</th>
              <th className="p-3">Teléfono</th>
              <th className="p-3">Localidad</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Cuenta</th>
              <th className="p-3">Pedidos</th>
              <th className="p-3 text-right">Total comprado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map((c) => {
              const valid = c.orders.filter((o) => o.status !== "cancelado");
              return (
                <tr key={c.id}>
                  <td className="p-3">
                    <Link href={`/admin/clientes/${c.id}`} className="font-medium underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="p-3">{c.phone}</td>
                  <td className="p-3">{c.city ?? "—"}</td>
                  <td className="p-3 capitalize">{c.type}</td>
                  <td className="p-3">{c.auth_user_id ? "Sí" : "—"}</td>
                  <td className="p-3">{valid.length}</td>
                  <td className="p-3 text-right">{formatARS(valid.reduce((n, o) => n + o.subtotal + o.shipping_cost, 0))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-neutral-500">No hay clientes.</p>}
      </div>
    </div>
  );
}
