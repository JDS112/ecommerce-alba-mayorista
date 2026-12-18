import { METHOD_LABEL } from "@/lib/ledger";
import Link from "next/link";
import { Plus } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hoursAgo, minutesOfDayAR, startOfTodayAR } from "@/lib/dates";
import { formatARS } from "@/lib/format";
import { Empty, PageHeader, panelBox, primaryButton } from "@/components/admin/ui";

const hhmm = (iso: string) => {
  const m = minutesOfDayAR(iso);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

type Sale = { id: string; number: number; created_at: string; total: number; payment_method: string | null; order_items: { quantity: number }[] };

/** A vendedor's start screen: what they sold today and what is waiting. No business-wide totals. */
export async function SellerHome({ userId, name }: { userId: string; name: string }) {
  const db = supabaseAdmin();
  const now = new Date();
  const [{ data }, { count: waiting }, oldest] = await Promise.all([
    db
      .from("orders")
      .select("id, number, created_at, total, payment_method, order_items(quantity)")
      .eq("seller_id", userId)
      .neq("status", "cancelado")
      .gte("created_at", startOfTodayAR(now))
      .order("created_at", { ascending: false }),
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
    db.from("orders").select("number, created_at").eq("status", "nuevo").order("created_at").limit(1).maybeSingle(),
  ]);
  const sales = (data ?? []) as Sale[];
  const total = sales.reduce((n, s) => n + s.total, 0);
  const pieces = sales.reduce((n, s) => n + s.order_items.reduce((m, i) => m + i.quantity, 0), 0);
  const first = name.split(" ")[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Hola, ${first}`}
        sub="Tus ventas de hoy en el local"
        action={
          <Link href="/admin/pos" className={primaryButton}>
            <Plus size={16} aria-hidden /> Nueva venta
          </Link>
        }
      />

      <section className={`${panelBox} grid gap-6 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-linea`} aria-label="Tus cifras de hoy">
        <div className="sm:pr-6">
          <p className="text-sm font-medium text-tinta-2">Vendiste hoy</p>
          <p className="mt-2 text-5xl font-extrabold leading-none tracking-tighter [font-variant-numeric:proportional-nums]">{formatARS(total)}</p>
        </div>
        <div className="sm:px-6">
          <p className="text-sm font-medium text-tinta-2">Prendas</p>
          <p className="mt-3 text-4xl font-bold leading-none tracking-tight [font-variant-numeric:proportional-nums]">{pieces}</p>
          <p className="mt-2 text-sm text-tinta-2">
            en {sales.length} {sales.length === 1 ? "venta" : "ventas"}
          </p>
        </div>
        <Link href="/admin/pedidos?estado=nuevo" className="group sm:pl-6">
          <p className="text-sm font-medium text-tinta-2 group-hover:text-tinta">Pedidos web que esperan</p>
          <p className={`mt-3 text-4xl font-bold leading-none tracking-tight ${waiting ? "text-flor-fuerte" : ""}`}>{waiting ?? 0}</p>
          <p className="mt-2 text-sm text-tinta-2">{oldest.data ? `El más antiguo ${hoursAgo(oldest.data.created_at, now)} · #${oldest.data.number}` : "Nada pendiente"}</p>
        </Link>
      </section>

      <section className={`${panelBox} !p-0`} aria-labelledby="mis-ventas">
        <h2 id="mis-ventas" className="px-5 pt-5 font-semibold md:px-6">
          Tus ventas de hoy
        </h2>
        {sales.length === 0 ? (
          <Empty>Todavía no registraste ventas hoy.</Empty>
        ) : (
          <ul className="mt-2 divide-y divide-linea text-sm">
            {sales.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/pedidos/${s.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-5 py-3 transition-colors hover:bg-niebla md:px-6">
                  <span className="font-bold">#{s.number}</span>
                  <span className="text-tinta-2">
                    {hhmm(s.created_at)} · {s.order_items.reduce((m, i) => m + i.quantity, 0)} prendas{s.payment_method && ` · ${METHOD_LABEL[s.payment_method] ?? s.payment_method}`}
                  </span>
                  <span className="font-semibold tabular-nums">{formatARS(s.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
