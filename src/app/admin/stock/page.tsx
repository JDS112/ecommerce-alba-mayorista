import { requireStaff } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { Pencil, X } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { sortSizes } from "@/lib/catalog";
import { formatDateTimeAR } from "@/lib/dates";
import { staffNames } from "@/lib/staff";
import { PageHeader, Pagination, panelBox } from "@/components/admin/ui";
import { lastPage, pageParam, pageSlice } from "@/lib/paging";
import { getBranches } from "@/lib/branches";
import { StockAdjust, type ShelfBranch } from "./StockAdjust";
import { StockTransfer } from "./StockTransfer";
import { StockFilters, type StockFilter } from "./StockFilters";
import { ZeroProduct } from "./ZeroProduct";

export const metadata: Metadata = { title: "Stock" };

// Each product is a whole color × size grid, so fewer per page than a table row.
const STOCK_PER_PAGE = 20;

type Row = { id: string; color: string; size: string; sku: string | null; stock: number; products: { id: string; name: string; active: boolean } };
type Movement = { id: string; delta: number; reason: string; note: string | null; created_at: string; user_id: string | null; branch_id: string | null; orders: { number: number; seller_id: string | null } | null; purchases: { suppliers: { name: string } } | null };

const REASON: Record<string, string> = {
  pedido: "Pedido web (reserva)",
  venta_local: "Venta local",
  cancelacion: "Cancelación",
  ajuste: "Ajuste",
  compra: "Compra",
  traspaso: "Traspaso",
  asignacion: "Pedido web preparado",
};

export default async function StockPage({ searchParams }: PageProps<"/admin/stock">) {
  await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  // `bajo=1` is the old link from the dashboard's low-stock card.
  const filter: StockFilter = sp.f === "agotado" ? "agotado" : sp.f === "poco" || sp.bajo === "1" ? "poco" : "todo";
  const selectedId = typeof sp.v === "string" && z.uuid().safeParse(sp.v).success ? sp.v : null;
  const db = supabaseAdmin();
  const [settings, branches, { data: shelves }] = await Promise.all([
    getSettings(),
    getBranches(),
    // shortcut: every branch × variant row in one query (1000-row cap, like the variants below); page it past that.
    db.from("branch_stock").select("branch_id, variant_id, stock").gt("stock", 0),
  ]);
  const low = settings.low_stock_threshold;
  const branch = branches.find((b) => b.id === sp.s) ?? null;
  const onShelf = new Map<string, Map<string, number>>();
  for (const r of shelves ?? []) onShelf.set(r.variant_id, (onShelf.get(r.variant_id) ?? new Map()).set(r.branch_id, r.stock));
  const physical = (variantId: string) => [...(onShelf.get(variantId)?.values() ?? [])].reduce((n, s) => n + s, 0);
  // Grid number: that branch's shelf, or every branch's together.
  const shown = (variantId: string) => (branch ? (onShelf.get(variantId)?.get(branch.id) ?? 0) : physical(variantId));
  const [{ data }, history] = await Promise.all([
    db.from("variants").select("id, color, size, sku, stock, products!inner(id, name, active)"),
    selectedId
      ? db.from("stock_movements").select("id, delta, reason, note, created_at, user_id, branch_id, orders(number, seller_id), purchases(suppliers(name))").eq("variant_id", selectedId).order("created_at", { ascending: false }).limit(15)
      : Promise.resolve({ data: null }),
  ]);
  // shortcut: loads all variants (Supabase caps a query at 1000 rows) and filters in memory; move filtering to SQL past ~1000 variants.
  const all = ((data ?? []) as unknown as Row[]).map((v) => ({ ...v, available: v.stock, stock: shown(v.id) }));
  const needle = q.toLowerCase();
  const matchesText = (v: Row) => !needle || [v.products.name, v.color, v.sku ?? ""].some((s) => s.toLowerCase().includes(needle));
  const matchesFilter = (v: Row, f: StockFilter) => (f === "agotado" ? v.stock === 0 : f === "poco" ? v.stock <= low : true);
  const counts: Record<StockFilter, number> = {
    todo: all.filter(matchesText).length,
    poco: all.filter((v) => matchesText(v) && matchesFilter(v, "poco")).length,
    agotado: all.filter((v) => matchesText(v) && matchesFilter(v, "agotado")).length,
  };
  const hit = (v: Row) => matchesText(v) && matchesFilter(v, filter);

  // One block per product that has at least one matching variant; the block still shows its whole grid.
  const groups = new Map<string, Row[]>();
  for (const v of all) groups.set(v.products.id, [...(groups.get(v.products.id) ?? []), v]);
  const products = [...groups.values()].filter((vs) => vs.some(hit)).sort((a, b) => a[0].products.name.localeCompare(b[0].products.name));
  const page = Math.min(pageParam(sp.p), lastPage(products.length, STOCK_PER_PAGE));

  const moves = (history.data ?? []) as unknown as Movement[];
  // Manual adjustments carry their own user; sales and cancellations show the order's seller (web orders have none).
  const byOf = (m: Movement) => m.user_id ?? m.orders?.seller_id ?? null;
  const people = await staffNames(
    (await db.from("admins").select("user_id, name").in("user_id", [...new Set(moves.map(byOf).filter((x): x is string => !!x))])).data ?? [],
  );
  const selected = selectedId ? all.find((v) => v.id === selectedId) : undefined;
  const units = all.reduce((n, v) => n + v.stock, 0);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  // Panel: active branches, plus a closed one only while it still holds units of this variant.
  const shelfOf = (variantId: string): ShelfBranch[] =>
    branches.filter((b) => b.active || (onShelf.get(variantId)?.get(b.id) ?? 0) > 0).map((b) => ({ id: b.id, name: b.name, stock: onShelf.get(variantId)?.get(b.id) ?? 0 }));
  const href = (v?: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (filter !== "todo") p.set("f", filter);
    if (branch) p.set("s", branch.id);
    if (page > 1) p.set("p", String(page));
    if (v) p.set("v", v);
    const s = p.toString();
    return s ? `/admin/stock?${s}` : "/admin/stock";
  };
  const tone = (n: number) => (n === 0 ? "bg-error-suave text-error" : n <= low ? "bg-flor-suave text-flor-tinta" : "bg-white text-tinta");

  return (
    <div>
      <PageHeader
        title="Stock"
        sub={
          <>
            {units.toLocaleString("es-AR")} prendas {branch ? `en ${branch.name}` : "en total"} · {groups.size} productos
          </>
        }
      />
      <StockFilters q={q} filter={filter} counts={counts} low={low} branches={branches.filter((b) => b.active)} branch={branch?.id ?? null} />

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {products.length === 0 && (
            <p className={`${panelBox} text-center text-sm text-tinta-2`}>{filter === "agotado" ? "No hay talles agotados." : filter === "poco" ? `Nada con ${low} o menos.` : "No hay productos que coincidan."}</p>
          )}
          {pageSlice(products, page, STOCK_PER_PAGE).map((vs) => {
            const p = vs[0].products;
            const colors = [...new Set(vs.map((v) => v.color))].sort((a, b) => a.localeCompare(b));
            const sizes = [...new Set(vs.map((v) => v.size))].sort(sortSizes);
            const cell = new Map(vs.map((v) => [`${v.color}|${v.size}`, v]));
            const total = vs.reduce((n, v) => n + v.stock, 0);
            return (
              <section key={p.id} aria-labelledby={`p-${p.id}`} className="rounded-2xl bg-white p-4 md:p-5">
                <header className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                  <h2 id={`p-${p.id}`} className="mr-auto text-base font-semibold">
                    {p.name}
                    {!p.active && <span className="ml-2 rounded-sm bg-niebla px-1.5 py-0.5 text-xs font-medium text-tinta-2">Oculto en la tienda</span>}
                  </h2>
                  <span className="tabular-nums text-tinta-2">{total} en total</span>
                  <Link href={`/admin/productos/${p.id}`} className="inline-flex items-center gap-1 text-tinta-2 hover:text-tinta">
                    <Pencil size={14} aria-hidden /> Editar
                  </Link>
                  {branch && <ZeroProduct productId={p.id} branchId={branch.id} branchName={branch.name} name={p.name} sizes={vs.filter((v) => v.stock > 0).length} units={total} />}
                </header>
                <div className="overflow-x-auto">
                  <table className="text-sm">
                    <thead>
                      <tr>
                        <th className="sticky left-0 bg-white"><span className="sr-only">Color</span></th>
                        {sizes.map((s) => (
                          <th key={s} scope="col" className="min-w-14 px-1 pb-1.5 text-center text-xs font-medium text-tinta-2">
                            {s}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {colors.map((c) => (
                        <tr key={c}>
                          <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white py-1 pr-4 text-left font-normal text-tinta-2">
                            {c}
                          </th>
                          {sizes.map((s) => {
                            const v = cell.get(`${c}|${s}`);
                            if (!v) return <td key={s} className="p-1 text-center text-apagado" aria-label="No existe">·</td>;
                            const on = v.id === selectedId;
                            return (
                              <td key={s} className="p-1">
                                <Link
                                  href={href(on ? undefined : v.id)}
                                  scroll={false}
                                  aria-current={on ? "true" : undefined}
                                  aria-label={`${p.name}, ${c}, talle ${s}: ${v.stock} en stock`}
                                  className={`flex h-10 min-w-12 items-center justify-center rounded-md border font-semibold tabular-nums transition-colors ${tone(v.stock)} ${
                                    on ? "border-noche outline-2 outline-offset-1 outline-noche" : "border-linea hover:border-tinta-2"
                                  } ${hit(v) ? "" : "opacity-35"}`}
                                >
                                  {v.stock}
                                </Link>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
          <Pagination path="/admin/stock" params={sp} page={page} total={products.length} per={STOCK_PER_PAGE} />
        </div>

        <aside className={`${panelBox} order-first lg:sticky lg:top-6 lg:order-none ${selected ? "" : "hidden lg:block"}`} aria-label="Movimiento de stock">
          {selected ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{selected.products.name}</h2>
                  <p className="text-sm text-tinta-2">
                    {selected.color} · talle {selected.size}
                    {selected.sku && ` · ${selected.sku}`}
                  </p>
                </div>
                <Link href={href()} scroll={false} aria-label="Cerrar" className="rounded-md p-1.5 text-tinta-2 hover:bg-niebla hover:text-tinta">
                  <X size={18} aria-hidden />
                </Link>
              </div>
              <section aria-labelledby="por-sucursal" className="space-y-2">
                <h3 id="por-sucursal" className="text-sm font-semibold">Por sucursal</h3>
                <ul className="divide-y divide-linea rounded-md border border-linea text-sm">
                  {shelfOf(selected.id).map((b) => (
                    <li key={b.id} className={`flex justify-between px-3 py-2 ${b.id === branch?.id ? "font-semibold" : ""}`}>
                      <span>{b.name}</span>
                      <span className="tabular-nums">{b.stock}</span>
                    </li>
                  ))}
                </ul>
                {physical(selected.id) > selected.available && (
                  <p className="text-xs text-tinta-2">
                    {physical(selected.id) - selected.available} reservadas por pedidos web sin sucursal asignada · {selected.available} disponibles para vender.
                  </p>
                )}
              </section>
              <StockAdjust key={selected.id} variantId={selected.id} branches={shelfOf(selected.id).filter((b) => branches.find((x) => x.id === b.id)?.active)} initialBranch={branch?.id ?? shelfOf(selected.id).find((b) => b.stock > 0)?.id ?? branches[0].id} low={low} />
              {branches.filter((b) => b.active).length > 1 && (
                <section aria-labelledby="traspaso" className="space-y-3 border-t border-linea pt-5">
                  <h3 id="traspaso" className="text-sm font-semibold">Pasar a otra sucursal</h3>
                  <StockTransfer key={selected.id} variantId={selected.id} branches={shelfOf(selected.id)} />
                </section>
              )}
              <section aria-labelledby="movimientos" className="border-t border-linea pt-5">
                <h3 id="movimientos" className="mb-2 text-sm font-semibold">
                  Últimos movimientos
                </h3>
                {moves.length ? (
                  <ul className="divide-y divide-linea text-sm">
                    {moves.map((m) => (
                      <li key={m.id} className="flex items-baseline gap-3 py-2">
                        <span className={`w-10 shrink-0 text-right font-semibold tabular-nums ${m.delta > 0 ? "text-ok" : "text-error"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block">
                            {m.reason === "ajuste" && m.note ? m.note : REASON[m.reason]}
                            {m.orders && ` #${m.orders.number}`}
                            {m.purchases && ` · ${m.purchases.suppliers.name}`}
                            {m.branch_id && branchName.get(m.branch_id) && <span className="text-tinta-2"> · {branchName.get(m.branch_id)}</span>}
                          </span>
                          <span className="block text-xs text-tinta-2">
                            {formatDateTimeAR(m.created_at)}
                            {people.get(byOf(m) ?? "") && ` · ${people.get(byOf(m)!)}`}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-tinta-2">Todavía no tiene movimientos.</p>
                )}
              </section>
            </div>
          ) : (
            <div className="space-y-4 text-sm text-tinta-2">
              <p>Tocá un número de la grilla para sumar mercadería, registrar una salida o cargar un conteo.</p>
              <ul className="space-y-2">
                <li className="flex items-center gap-2">
                  <span className="size-4 rounded-sm border border-linea bg-white" aria-hidden /> Con stock
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-4 rounded-sm bg-flor-suave" aria-hidden /> Poco stock ({low} o menos)
                </li>
                <li className="flex items-center gap-2">
                  <span className="size-4 rounded-sm bg-error-suave" aria-hidden /> Agotado
                </li>
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
