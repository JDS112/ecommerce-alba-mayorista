import { requireStaff } from "@/lib/auth";
import { StatusPill } from "@/components/admin/ui";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { staffNames } from "@/lib/staff";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { getBranches } from "@/lib/branches";
import { inputClass, secondaryButton } from "@/components/admin/ui";
import { z } from "zod";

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
  contact_name: string | null;
  customers: { name: string; phone: string } | null;
  seller_id: string | null;
  branch_id: string | null;
  order_items: { branch_id: string | null }[];
};

export default async function PedidosPage({ searchParams }: PageProps<"/admin/pedidos">) {
  await requireStaff();
  const sp = await searchParams;
  const estado = typeof sp.estado === "string" && sp.estado in STATUS_LABEL ? sp.estado : "";
  const origen = sp.origen === "web" || sp.origen === "local" ? sp.origen : "";
  const uuid = (v: unknown) => (typeof v === "string" && z.uuid().safeParse(v).success ? v : "");
  // sucursal: a branch id (counter sales there), or "sin-asignar" (web orders still waiting for a branch).
  const sucursal = sp.sucursal === "sin-asignar" ? "sin-asignar" : uuid(sp.sucursal);
  const vendedora = uuid(sp.vendedora);
  const pending = sucursal === "sin-asignar";
  let query = supabaseAdmin()
    .from("orders")
    .select(`id, number, origin, status, created_at, total, price_type, seller_id, branch_id, contact_name, customers(name, phone), order_items(branch_id)`)
    .order("created_at", { ascending: false })
    .limit(300); // shortcut: latest 300 only; add pagination when history grows
  if (estado) query = query.eq("status", estado);
  if (origen) query = query.eq("origin", origen);
  if (vendedora) query = query.eq("seller_id", vendedora);
  if (pending) query = query.eq("origin", "web").neq("status", "cancelado").is("order_items.branch_id", null);
  else if (sucursal) query = query.eq("branch_id", sucursal);
  const [{ data }, branches] = await Promise.all([query, getBranches()]);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const orders = (data ?? []) as unknown as Row[];
  const { data: staff } = await supabaseAdmin().from("admins").select("user_id, name, active").order("name");
  const sellers = await staffNames(staff ?? []);
  /** Where the clothes came from: the counter's branch, or for web orders the branches assigned so far. */
  const from = (o: Row) => {
    if (o.origin === "local") return (o.branch_id && branchName.get(o.branch_id)) ?? "—";
    if (o.status !== "cancelado" && o.order_items.some((i) => !i.branch_id)) return null;
    return [...new Set(o.order_items.map((i) => i.branch_id && branchName.get(i.branch_id)).filter(Boolean))].join(", ") || "—";
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-noche bg-noche text-white" : "border-linea bg-white hover:bg-niebla"}`;
  const href = (e: string, o: string) =>
    `/admin/pedidos?${new URLSearchParams({ ...(e && { estado: e }), ...(o && { origen: o }), ...(sucursal && { sucursal }), ...(vendedora && { vendedora }) })}`;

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
      <form action="/admin/pedidos" className="flex flex-wrap items-end gap-3">
        {estado && <input type="hidden" name="estado" value={estado} />}
        {origen && <input type="hidden" name="origen" value={origen} />}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Sucursal</span>
          <select name="sucursal" defaultValue={sucursal} className={inputClass}>
            <option value="">Todas</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
                {b.active ? "" : " (cerrada)"}
              </option>
            ))}
            <option value="sin-asignar">Web sin sucursal asignada</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Vendedora</span>
          <select name="vendedora" defaultValue={vendedora} className={inputClass}>
            <option value="">Todas</option>
            {(staff ?? []).map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {sellers.get(s.user_id)}
                {s.active ? "" : " (baja)"}
              </option>
            ))}
          </select>
        </label>
        <button className={secondaryButton}>Filtrar</button>
        {(sucursal || vendedora) && (
          <Link href={`/admin/pedidos?${new URLSearchParams({ ...(estado && { estado }), ...(origen && { origen }) })}`} className="pb-2 text-sm text-tinta-2 underline hover:text-tinta">
            Quitar filtros
          </Link>
        )}
      </form>
      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-linea text-tinta-2">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">Fecha</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Origen</th>
              <th className="p-3">Sucursal</th>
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
                <td className="p-3">{o.contact_name ?? o.customers?.name ?? "—"}</td>
                <td className="p-3">{o.origin === "web" ? "Web" : "Local"}</td>
                <td className="p-3">
                  {from(o) ?? <span className="rounded-sm bg-flor-suave px-1.5 py-0.5 text-xs font-semibold text-flor-tinta">Sin asignar</span>}
                </td>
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
