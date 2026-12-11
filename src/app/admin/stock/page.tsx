import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import type { Metadata } from "next";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { sortSizes } from "@/lib/catalog";
import { formatDateTimeAR } from "@/lib/dates";
import { inputClass } from "@/components/admin/ui";
import { StockAdjust } from "./StockAdjust";

export const metadata: Metadata = { title: "Stock" };

type Row = { id: string; color: string; size: string; sku: string | null; stock: number; products: { name: string; active: boolean } };

const REASON: Record<string, string> = { pedido: "Pedido web", venta_local: "Venta local", cancelacion: "Cancelación", ajuste: "Ajuste" };

export default async function StockPage({ searchParams }: PageProps<"/admin/stock">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const bajo = sp.bajo === "1";
  const historyId = typeof sp.v === "string" && z.uuid().safeParse(sp.v).success ? sp.v : null;
  const db = supabaseAdmin();
  const settings = await getSettings();
  const [{ data }, history] = await Promise.all([
    db.from("variants").select("id, color, size, sku, stock, products!inner(name, active)"),
    historyId
      ? db.from("stock_movements").select("id, delta, reason, note, created_at, orders(number)").eq("variant_id", historyId).order("created_at", { ascending: false }).limit(20)
      : Promise.resolve({ data: null }),
  ]);
  // shortcut: loads all variants (Supabase caps a query at 1000 rows) and filters in memory; move filtering to SQL past ~1000 variants.
  const rows = ((data ?? []) as unknown as Row[])
    .filter((v) => !q || v.products.name.toLowerCase().includes(q) || (v.sku ?? "").toLowerCase().includes(q))
    .filter((v) => !bajo || v.stock <= settings.low_stock_threshold)
    .sort((a, b) => a.products.name.localeCompare(b.products.name) || a.color.localeCompare(b.color) || sortSizes(a.size, b.size));
  const historyRow = historyId ? ((data ?? []) as unknown as Row[]).find((v) => v.id === historyId) : null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Stock</h1>
      <form className="flex flex-wrap items-center gap-3" action="/admin/stock">
        <input name="q" defaultValue={q} placeholder="Buscar producto o SKU" aria-label="Buscar" className={`${inputClass} max-w-xs`} />
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="bajo" value="1" defaultChecked={bajo} /> Solo poco stock (≤ {settings.low_stock_threshold})
        </label>
        <button className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white">Filtrar</button>
      </form>

      {historyRow && (
        <section className="rounded-xl border border-neutral-200 bg-white p-5">
          <h2 className="mb-2 font-semibold">
            Movimientos: {historyRow.products.name} · {historyRow.color} · {historyRow.size}
          </h2>
          <ul className="divide-y divide-neutral-100 text-sm">
            {(history.data as unknown as { id: string; delta: number; reason: string; note: string | null; created_at: string; orders: { number: number } | null }[] | null)?.map((m) => (
              <li key={m.id} className="flex gap-4 py-1.5">
                <span className="w-32 text-neutral-500">{formatDateTimeAR(m.created_at)}</span>
                <span className={`w-12 font-medium ${m.delta > 0 ? "text-emerald-700" : "text-red-700"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                <span>
                  {REASON[m.reason]}
                  {m.orders && ` #${m.orders.number}`}
                  {m.note && ` — ${m.note}`}
                </span>
              </li>
            ))}
          </ul>
          {!history.data?.length && <p className="text-sm text-neutral-500">Sin movimientos.</p>}
        </section>
      )}

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="p-3">Producto</th>
              <th className="p-3">Color</th>
              <th className="p-3">Talle</th>
              <th className="p-3">SKU</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Movimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map((v) => (
              <tr key={v.id} className={v.products.active ? "" : "text-neutral-400"}>
                <td className="p-3">{v.products.name}</td>
                <td className="p-3">{v.color}</td>
                <td className="p-3">{v.size}</td>
                <td className="p-3 text-xs">{v.sku}</td>
                <td className="p-3">
                  <Link href={`/admin/stock?v=${v.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`underline ${v.stock <= settings.low_stock_threshold ? "font-semibold text-red-700" : ""}`}>
                    {v.stock}
                  </Link>
                </td>
                <td className="p-3">
                  <StockAdjust variantId={v.id} label={`${v.products.name} ${v.color} ${v.size}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-neutral-500">No hay variantes que coincidan.</p>}
      </div>
    </div>
  );
}
