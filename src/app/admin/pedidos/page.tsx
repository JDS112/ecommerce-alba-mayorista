import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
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
  shipping_cost: number;
  price_type: string;
  customers: { name: string; phone: string } | null;
};

export default async function PedidosPage({ searchParams }: PageProps<"/admin/pedidos">) {
  await requireAdmin();
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" && sp.estado in STATUS_LABEL ? sp.estado : "";
  const origen = sp.origen === "web" || sp.origen === "local" ? sp.origen : "";
  let query = supabaseAdmin()
    .from("orders")
    .select("id, number, origin, status, created_at, subtotal, shipping_cost, price_type, customers(name, phone)")
    .order("created_at", { ascending: false })
    .limit(300); // shortcut: latest 300 only; add pagination when history grows
  if (estado) query = query.eq("status", estado);
  if (origen) query = query.eq("origin", origen);
  const { data } = await query;
  const orders = (data ?? []) as unknown as Row[];

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white hover:bg-neutral-100"}`;
  const href = (e: string, o: string) => `/admin/pedidos?${new URLSearchParams({ ...(e && { estado: e }), ...(o && { origen: o }) })}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Pedidos</h1>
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
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Fecha</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Origen</th>
              <th className="p-3">Estado</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {orders.map((o) => (
              <tr key={o.id} className={o.status === "cancelado" ? "text-neutral-400" : ""}>
                <td className="p-3">
                  <Link href={`/admin/pedidos/${o.id}`} className="font-medium underline">
                    {o.number}
                  </Link>
                </td>
                <td className="p-3 whitespace-nowrap">{formatDateTimeAR(o.created_at)}</td>
                <td className="p-3">{o.customers?.name ?? "—"}</td>
                <td className="p-3">{o.origin === "web" ? "Web" : "Local"}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${o.status === "nuevo" ? "bg-amber-100 text-amber-900" : "bg-neutral-100"}`}>
                    {STATUS_LABEL[o.status]}
                  </span>
                </td>
                <td className="p-3 text-right">{formatARS(o.subtotal + o.shipping_cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="p-6 text-center text-neutral-500">No hay pedidos.</p>}
      </div>
    </div>
  );
}
