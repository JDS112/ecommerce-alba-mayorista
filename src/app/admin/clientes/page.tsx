import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/format";
import { inputClass } from "@/components/admin/ui";
import { balanceOf } from "@/lib/ledger";

export const metadata: Metadata = { title: "Clientes" };

type Row = {
  id: string;
  name: string;
  phone: string;
  city: string | null;
  type: string;
  auth_user_id: string | null;
  orders: { status: string; total: number }[];
  payments: { amount: number }[];
};

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const { data } = await supabaseAdmin()
    .from("customers")
    .select("id, name, phone, city, type, auth_user_id, orders(status, total), payments(amount)")
    .order("created_at", { ascending: false });
  // shortcut: in-memory search over up to 1000 customers (Supabase row cap); move to SQL when the list grows.
  const digits = q.replace(/\D/g, "");
  const debtors = sp.deuda === "1";
  const rows = ((data ?? []) as unknown as Row[])
    .map((c) => ({ ...c, balance: balanceOf(c.orders, c.payments) }))
    .filter((c) => (!q || c.name.toLowerCase().includes(q) || (digits && c.phone.includes(digits))) && (!debtors || c.balance > 0));
  const owed = rows.reduce((n, c) => n + Math.max(0, c.balance), 0);
  const perPhone = new Map<string, number>();
  for (const c of (data ?? []) as unknown as Row[]) perPhone.set(c.phone, (perPhone.get(c.phone) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <h1 className="text-[28px] font-bold tracking-tight">Clientes</h1>
      <form action="/admin/clientes" className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nombre o teléfono" aria-label="Buscar" className={`${inputClass} max-w-xs`} />
        {debtors && <input type="hidden" name="deuda" value="1" />}
        <button className="rounded-full bg-noche px-4 py-2 text-sm text-white">Buscar</button>
      </form>
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
        <Link href={debtors ? (q ? `/admin/clientes?q=${encodeURIComponent(q)}` : "/admin/clientes") : `/admin/clientes?deuda=1${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="font-medium underline">
          {debtors ? "Ver todos" : "Ver solo los que deben"}
        </Link>
        {debtors && <span className="text-tinta-2">Deuda total: <strong className="text-error tabular-nums">{formatARS(owed)}</strong></span>}
      </p>
      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-linea text-tinta-2">
            <tr>
              <th className="p-3">Nombre</th>
              <th className="p-3">Teléfono</th>
              <th className="p-3">Localidad</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Cuenta</th>
              <th className="p-3">Pedidos</th>
              <th className="p-3 text-right">Total comprado</th>
              <th className="p-3 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {rows.map((c) => {
              const valid = c.orders.filter((o) => o.status !== "cancelado");
              return (
                <tr key={c.id}>
                  <td className="p-3">
                    <Link href={`/admin/clientes/${c.id}`} className="font-medium underline">
                      {c.name}
                    </Link>
                    {(perPhone.get(c.phone) ?? 0) > 1 && (
                      <span className="ml-2 whitespace-nowrap rounded-full bg-flor-suave px-2 py-0.5 text-xs text-flor-tinta" title="Otro cliente tiene el mismo WhatsApp">
                        Repetido
                      </span>
                    )}
                  </td>
                  <td className="p-3">{c.phone}</td>
                  <td className="p-3">{c.city ?? "—"}</td>
                  <td className="p-3 capitalize">{c.type}</td>
                  <td className="p-3">{c.auth_user_id ? "Sí" : "—"}</td>
                  <td className="p-3">{valid.length}</td>
                  <td className="p-3 text-right">{formatARS(valid.reduce((n, o) => n + o.total, 0))}</td>
                  <td className={`p-3 text-right tabular-nums ${c.balance > 0 ? "font-semibold text-error" : "text-tinta-2"}`}>
                    {c.balance > 0 ? formatARS(c.balance) : c.balance < 0 ? `${formatARS(-c.balance)} a favor` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-tinta-2">No hay clientes.</p>}
      </div>
    </div>
  );
}
