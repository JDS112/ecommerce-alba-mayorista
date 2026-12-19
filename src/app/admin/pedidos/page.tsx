import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { staffNames } from "@/lib/staff";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { getBranches } from "@/lib/branches";
import { Empty, inputClass, PageHeader, Pagination, STATUS_ICON, StatusPill, tableClass, tdClass, thClass } from "@/components/admin/ui";
import { PER_PAGE, pageParam } from "@/lib/paging";
import { Select } from "@/components/admin/Select";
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
    .select(`id, number, origin, status, created_at, total, price_type, seller_id, branch_id, contact_name, customers(name, phone), ${pending ? "order_items!inner(branch_id)" : "order_items(branch_id)"}`, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("number", { ascending: false }); // tie-break so pages never repeat or skip a row
  if (estado) query = query.eq("status", estado);
  if (origen) query = query.eq("origin", origen);
  if (vendedora) query = query.eq("seller_id", vendedora);
  // !inner (above) turns the item filter into a row filter: only orders with at least one item still lacking a branch.
  if (pending) query = query.eq("origin", "web").neq("status", "cancelado").is("order_items.branch_id", null);
  else if (sucursal) query = query.eq("branch_id", sucursal);
  const page = pageParam(sp.p);
  const [{ data, count }, branches, { count: fresh }] = await Promise.all([
    query.range((page - 1) * PER_PAGE, page * PER_PAGE - 1),
    getBranches(),
    supabaseAdmin().from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
  ]);
  const total = count ?? 0;
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const orders = (data ?? []) as unknown as Row[];
  // A page past the end (old link, filter shrank the list): back to page 1 with the same filters.
  if (page > 1 && orders.length === 0) {
    const keep = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => e[0] !== "p" && typeof e[1] === "string"));
    redirect(`/admin/pedidos${keep.size ? `?${keep}` : ""}`);
  }
  const { data: staff } = await supabaseAdmin().from("admins").select("user_id, name, active").order("name");
  const sellers = await staffNames(staff ?? []);
  /** Where the clothes came from: the counter's branch, or for web orders the branches assigned so far. */
  const from = (o: Row) => {
    if (o.origin === "local") return (o.branch_id && branchName.get(o.branch_id)) ?? "—";
    if (o.status !== "cancelado" && o.order_items.some((i) => !i.branch_id)) return null;
    return [...new Set(o.order_items.map((i) => i.branch_id && branchName.get(i.branch_id)).filter(Boolean))].join(", ") || "—";
  };

  const who = (o: Row) => o.contact_name ?? o.customers?.name ?? null;
  const chip = (active: boolean) =>
    `inline-flex items-center whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-noche text-white" : "bg-white text-tinta-2 hover:text-tinta"}`;
  const href = (e: string, o: string) =>
    `/admin/pedidos?${new URLSearchParams({ ...(e && { estado: e }), ...(o && { origen: o }), ...(sucursal && { sucursal }), ...(vendedora && { vendedora }) })}`;
  const select = `${inputClass} h-10 py-0 sm:!w-auto`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pedidos"
        sub={`${total.toLocaleString("es-AR")} ${total === 1 ? "pedido" : "pedidos"}`}
      />
      <div className="space-y-3" role="search">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estado">
          <Link href={href("", origen)} aria-current={!estado ? "true" : undefined} className={chip(!estado)}>
            Todos
          </Link>
          {Object.entries(STATUS_LABEL).map(([k, label]) => {
            const Icon = STATUS_ICON[k as OrderStatus];
            return (
            <Link key={k} href={href(k, origen)} aria-current={estado === k ? "true" : undefined} className={chip(estado === k)}>
              <Icon size={15} aria-hidden className="mr-1.5 shrink-0" />
              {label}
              {k === "nuevo" && !!fresh && (
                <span className={`ml-1.5 rounded-full px-1.5 text-xs font-bold tabular-nums ${estado === k ? "bg-flor text-tinta" : "bg-flor-suave text-flor-tinta"}`}>
                  {fresh}
                  <span className="sr-only"> sin atender</span>
                </span>
              )}
            </Link>
            );
          })}
        </div>
        <form action="/admin/pedidos" className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {estado && <input type="hidden" name="estado" value={estado} />}
          {origen && <input type="hidden" name="origen" value={origen} />}
          <div className="flex gap-1.5" role="group" aria-label="Origen">
            {[
              ["", "Web y local"],
              ["web", "Web"],
              ["local", "Local"],
            ].map(([k, label]) => (
              <Link key={k} href={href(estado, k)} aria-current={origen === k ? "true" : undefined} className={chip(origen === k)}>
                {label}
              </Link>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-tinta-2">Sucursal</span>
            <Select
              autoSubmit
              name="sucursal"
              defaultValue={sucursal}
              className={select}
              options={[
                { value: "", label: "Todas" },
                ...branches.map((b) => ({ value: b.id, label: b.name + (b.active ? "" : " (cerrada)") })),
                { value: "sin-asignar", label: "Web sin sucursal asignada" },
              ]}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-tinta-2">Vendió</span>
            <Select
              autoSubmit
              name="vendedora"
              defaultValue={vendedora}
              className={select}
              options={[{ value: "", label: "Todas" }, ...(staff ?? []).map((s) => ({ value: s.user_id, label: (sellers.get(s.user_id) ?? "") + (s.active ? "" : " (baja)") }))]}
            />
          </label>
          {(estado || origen || sucursal || vendedora) && (
            <Link href="/admin/pedidos" className="text-sm text-tinta-2 underline hover:text-tinta">
              Limpiar filtros
            </Link>
          )}
        </form>
      </div>
      <div className="overflow-hidden rounded-2xl bg-white">
        {orders.length === 0 ? (
          <Empty>{estado || origen || sucursal || vendedora ? "Ningún pedido coincide con estos filtros." : "Todavía no hay pedidos."}</Empty>
        ) : (
          <>
            {/* Phone: one tappable card per order. */}
            <ul className="divide-y divide-linea md:hidden">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/pedidos/${o.id}`} className={`block space-y-1 px-4 py-3 active:bg-niebla ${o.status === "cancelado" ? "text-apagado" : ""}`}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-semibold tabular-nums">#{o.number}</span>
                      <StatusPill status={o.status} />
                    </span>
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">{who(o) ?? <span className="text-tinta-2">Sin cliente</span>}</span>
                      <span className="font-semibold tabular-nums">{formatARS(o.total)}</span>
                    </span>
                    <span className="block text-xs text-tinta-2">
                      {formatDateTimeAR(o.created_at)} · {origin(o)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <table className={`${tableClass} hidden md:table`}>
              <thead className="border-b border-linea">
                <tr>
                  <th className={thClass}>Pedido</th>
                  <th className={thClass}>Fecha</th>
                  <th className={thClass}>Cliente</th>
                  <th className={thClass}>Origen</th>
                  <th className={thClass}>Vendió</th>
                  <th className={thClass}>Estado</th>
                  <th className={`${thClass} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {orders.map((o) => (
                  <tr key={o.id} className={`relative transition-colors hover:bg-niebla/60 ${o.status === "cancelado" ? "text-apagado" : ""}`}>
                    <td className={tdClass}>
                      {/* The link's ::after covers the whole row, so any cell opens the order. */}
                      <Link href={`/admin/pedidos/${o.id}`} className="font-semibold tabular-nums after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-hoja">
                        #{o.number}
                      </Link>
                    </td>
                    <td className={`${tdClass} whitespace-nowrap tabular-nums text-tinta-2`}>{formatDateTimeAR(o.created_at)}</td>
                    <td className={tdClass}>{who(o) ?? <span className="text-tinta-2">—</span>}</td>
                    <td className={tdClass}>
                      {origin(o)}
                    </td>
                    <td className={tdClass}>{(o.seller_id && sellers.get(o.seller_id)) ?? <span className="text-tinta-2">—</span>}</td>
                    <td className={tdClass}>
                      <StatusPill status={o.status} />
                    </td>
                    <td className={`${tdClass} text-right font-semibold tabular-nums`}>{formatARS(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
      <Pagination path="/admin/pedidos" params={sp} page={page} total={total} />
    </div>
  );

  /** "Local · Principal", "Web · Galería", or "Web" plus a turquoise "Sin asignar" while a web order waits for a branch. */
  function origin(o: Row) {
    const where = from(o);
    return (
      <span className="whitespace-nowrap">
        {o.origin === "web" ? "Web" : "Local"}
        {where === null ? (
          <span className="ml-1.5 rounded-sm bg-flor-suave px-1.5 py-0.5 text-xs font-semibold text-flor-tinta">Sin asignar</span>
        ) : (
          where !== "—" && <span className="text-tinta-2"> · {where}</span>
        )}
      </span>
    );
  }
}
