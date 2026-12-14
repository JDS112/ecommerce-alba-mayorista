import { requireStaff } from "@/lib/auth";
import { StatusPill } from "@/components/admin/ui";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { staffNames } from "@/lib/staff";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";

export const metadata: Metadata = { title: "Pedidos" };

type Row = {
  id: string;
  number: number;
  origin: "web" | "local";
  status: OrderStatus;
  created_at: string;
  subtotal: number;
  total: number;
  price_type: string;
  customers: { name: string; phone: string } | null;
  seller_id: string | null;
};

export default async function PedidosPage({ searchParams }: PageProps<"/admin/pedidos">) {
  await requireStaff();
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" && sp.estado in STATUS_LABEL ? sp.estado : "";
  const origen = sp.origen === "web" || sp.origen === "local" ? sp.origen : "";
  let query = supabaseAdmin()
    .from("orders")
    .select("id, number, origin, status, created_at, total, price_type, seller_id, customers(name, phone)")
    .order("created_at", { ascending: false })
    .limit(300); // shortcut: latest 300 only; add pagination when history grows
  if (estado) query = query.eq("status", estado);
  if (origen) query = query.eq("origin", origen);
  const { data } = await query;
  const orders = (data ?? []) as unknown as Row[];
  const { data: staff } = await supabaseAdmin().from("admins").select("user_id, name");
  const sellers = await staffNames(staff ?? []);

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-noche bg-noche text-white" : "border-linea bg-white hover:bg-niebla"}`;
  const href = (e: string, o: string) => `/admin/pedidos?${new URLSearchParams({ ...(e && { estado: e }), ...(o && { origen: o }) })}`;

  return (
    <div className="space-y-6">
      <h1 className="text-[28px] font-bold tracking-tight">Pedidos</h1>
      <div className="flex flex-wrap gap-2">
        <Link href={href("", origen)} className={chip(!estado)}>
          Todos
        </Link>
        {Object.entries(STATUS_LABEL).map(([k, label]) => (
          <Link key={k} href={href(k, origen)} className={chip(estado === k)}>
            {label}
          </Link>
        ))}
      </div>
      <div className="flex gap-2">
        {[
          ["", "Web y local"],
          ["web", "Web"],
          ["local", "Local"],
        ].map(([k, label]) => (
          <Link key={k} href={href(estado, k)} className={chip(origen === k)}>
            {label}
          </Link>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-linea text-tinta-2">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Fecha</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Origen</th>
              <th className="p-3">Vendió</th>
              <th className="p-3">Estado</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {orders.map((o) => (
              <tr key={o.id} className={o.status === "cancelado" ? "text-apagado" : ""}>
                <td className="p-3">
                  <Link href={`/admin/pedidos/${o.id}`} className="font-medium underline">
                    {o.number}
                  </Link>
                </td>
                <td className="p-3 whitespace-nowrap">{formatDateTimeAR(o.created_at)}</td>
                <td className="p-3">{o.customers?.name ?? "—"}</td>
                <td className="p-3">{o.origin === "web" ? "Web" : "Local"}</td>
                <td className="p-3">{(o.seller_id && sellers.get(o.seller_id)) ?? "—"}</td>
                <td className="p-3">
                  <StatusPill status={o.status} />
                </td>
                <td className="p-3 text-right">{formatARS(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="p-6 text-center text-tinta-2">No hay pedidos.</p>}
      </div>
    </div>
  );
}
