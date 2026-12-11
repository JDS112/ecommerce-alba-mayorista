import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { startOfTodayAR } from "@/lib/dates";
import { formatARS } from "@/lib/format";

export default async function ResumenPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const settings = await getSettings();
  const [nuevos, hoy, bajos] = await Promise.all([
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
    db.from("orders").select("subtotal, shipping_cost").neq("status", "cancelado").gte("created_at", startOfTodayAR()),
    db
      .from("variants")
      .select("id, color, size, stock, products!inner(name, active)")
      .eq("products.active", true)
      .lte("stock", settings.low_stock_threshold)
      .order("stock")
      .limit(50),
  ]);
  const ventasHoy = (hoy.data ?? []).reduce((n, o) => n + o.subtotal + o.shipping_cost, 0);
  const low = (bajos.data ?? []) as unknown as { id: string; color: string; size: string; stock: number; products: { name: string } }[];

  const card = "rounded-xl border border-neutral-200 bg-white p-5";
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Resumen</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/admin/pedidos?estado=nuevo" className={`${card} hover:border-neutral-400`}>
          <p className="text-sm text-neutral-500">Pedidos nuevos</p>
          <p className="text-3xl font-semibold">{nuevos.count ?? 0}</p>
        </Link>
        <div className={card}>
          <p className="text-sm text-neutral-500">Ventas de hoy (web + local)</p>
          <p className="text-3xl font-semibold">{formatARS(ventasHoy)}</p>
        </div>
      </div>
      <section className={card}>
        <h2 className="mb-3 font-semibold">Poco stock (≤ {settings.low_stock_threshold})</h2>
        {low.length === 0 ? (
          <p className="text-sm text-neutral-500">Todo con stock.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-sm">
            {low.map((v) => (
              <li key={v.id} className="flex justify-between py-2">
                <span>
                  {v.products.name} · {v.color} · {v.size}
                </span>
                <span className={v.stock === 0 ? "font-semibold text-red-700" : ""}>{v.stock}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href="/admin/stock?bajo=1" className="mt-3 inline-block text-sm underline">
          Ir a stock
        </Link>
      </section>
    </div>
  );
}
