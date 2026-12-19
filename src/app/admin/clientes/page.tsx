import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/format";
import { PageHeader, Pagination } from "@/components/admin/ui";
import { lastPage, pageParam, pageSlice } from "@/lib/paging";
import { LiveSearch } from "@/components/admin/LiveSearch";

export const metadata: Metadata = { title: "Clientes" };

type Row = {
  id: string;
  name: string;
  phone: string;
  city: string | null;
  type: string;
  auth_user_id: string | null;
  orders: { status: string; total: number }[];
};

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const { data } = await supabaseAdmin()
    .from("customers")
    .select("id, name, phone, city, type, auth_user_id, orders(status, total)")
    .order("created_at", { ascending: false });
  // shortcut: in-memory search over up to 1000 customers (Supabase row cap); move to SQL when the list grows.
  const digits = q.replace(/\D/g, "");
  const rows = ((data ?? []) as unknown as Row[]).filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.includes(digits)));
  const page = Math.min(pageParam(sp.p), lastPage(rows.length));
  const perPhone = new Map<string, number>();
  for (const c of (data ?? []) as unknown as Row[]) perPhone.set(c.phone, (perPhone.get(c.phone) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <PageHeader title="Clientes" sub={`${data?.length ?? 0} ${data?.length === 1 ? "cliente" : "clientes"}`} />
      <LiveSearch label="Buscar clientes" placeholder="Buscar por nombre o teléfono" />
      {q && (
        <p className="text-sm text-tinta-2 tabular-nums" aria-live="polite">
          {rows.length} {rows.length === 1 ? "cliente coincide" : "clientes coinciden"}
        </p>
      )}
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
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {pageSlice(rows, page).map((c) => {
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
                  <td className="p-3 text-right tabular-nums">{formatARS(valid.reduce((n, o) => n + o.total, 0))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-tinta-2">No hay clientes.</p>}
      </div>
      <Pagination path="/admin/clientes" params={sp} page={page} total={rows.length} />
    </div>
  );
}
