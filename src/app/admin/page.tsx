import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { SellerHome } from "./SellerHome";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { hoursAgo, minutesOfDayAR, startOfTodayAR } from "@/lib/dates";
import { formatARS } from "@/lib/format";
import type { OrderStatus } from "@/lib/orders";
import { Empty, PageHeader, StatusPill, panelBox, primaryButton } from "@/components/admin/ui";
import { getBranches } from "@/lib/branches";
import { PERIODS, buildStats, statsFrom, type Period, type StatOrder } from "@/lib/stats";
import { cellTimes, hoursOf, opensOn, resolveCell, shortHour, todayAR, weekdayOf, type ChangeRow, type TemplateRow } from "@/lib/shifts";
import { staffNames } from "@/lib/staff";
import { HourHeat, PriceSplit, SalesChart, TopProducts } from "./Charts";

type DayOrder = {
  id: string;
  number: number;
  status: OrderStatus;
  origin: "web" | "local";
  created_at: string;
  subtotal: number;
  total: number;
  price_type: string;
  order_items: { quantity: number }[];
};
type Waiting = DayOrder & { contact_name: string | null; contact_city: string | null; customers: { name: string; city: string | null } | null };
type Low = { id: string; color: string; size: string; stock: number; products: { name: string } };

const qty = (o: { order_items: { quantity: number }[] }) => o.order_items.reduce((n, i) => n + i.quantity, 0);

// Flat bands of the sky over 24 h (minutes): night, first light, day, dusk, night.
const SKY = [
  { from: 0, to: 360, className: "bg-noche" },
  { from: 360, to: 420, className: "bg-hoja" },
  { from: 420, to: 1140, className: "bg-dia" },
  { from: 1140, to: 1200, className: "bg-hoja" },
  { from: 1200, to: 1440, className: "bg-noche" },
];
const pct = (min: number) => `${(min / 1440) * 100}%`;

function DayHorizon({ orders, now }: { orders: DayOrder[]; now: Date }) {
  const nowMin = minutesOfDayAR(now.toISOString());
  const pending = orders.filter((o) => o.status === "nuevo").length;
  return (
    <section className={panelBox} aria-labelledby="horizonte">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="horizonte" className="font-semibold">
          Horizonte del día <span className="font-normal text-tinta-2">· {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}</span>
        </h2>
        {pending > 0 && (
          <p className="flex items-center gap-2 text-sm font-semibold text-flor-texto">
            <span aria-hidden className="size-2.5 rounded-full bg-flor-fuerte" /> {pending} de hoy esperan respuesta
          </p>
        )}
      </div>
      <div className="relative mt-8 h-14">
        <div className="absolute inset-0 overflow-hidden rounded-md" aria-hidden>
          {SKY.map((b) => (
            <div key={b.from} className={`absolute inset-y-0 ${b.className}`} style={{ left: pct(b.from), width: pct(b.to - b.from) }} />
          ))}
        </div>
        <ol aria-label="Pedidos de hoy por hora">
          {orders.map((o) => {
            const m = minutesOfDayAR(o.created_at);
            const isNew = o.status === "nuevo";
            const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
            return (
              <li key={o.id}>
                <Link
                  href={`/admin/pedidos/${o.id}`}
                  title={`#${o.number} · ${time} · ${o.origin === "web" ? "web" : "local"}`}
                  aria-label={`Pedido ${o.number}, ${time}${isNew ? ", nuevo" : ""}`}
                  className={
                    isNew
                      ? "absolute -top-2 size-4 -translate-x-1/2 rounded-full border-[3px] border-white bg-flor-fuerte transition-transform hover:scale-125"
                      : `absolute bottom-0 h-6 w-[3px] -translate-x-1/2 hover:h-9 ${o.status === "cancelado" ? "bg-apagado/60" : m < 420 || m >= 1200 ? "bg-noche-texto" : "bg-tinta"}`
                  }
                  style={{ left: pct(m) }}
                />
              </li>
            );
          })}
        </ol>
        <div aria-hidden className="absolute -inset-y-2 w-0.5 bg-tinta" style={{ left: pct(nowMin) }}>
          <span className="absolute -top-5 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold">
            ahora {String(Math.floor(nowMin / 60)).padStart(2, "0")}:{String(nowMin % 60).padStart(2, "0")}
          </span>
        </div>
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-[11px] text-tinta-2">
        {["00", "06", "12", "18", "24"].map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
    </section>
  );
}

/** Non-cancelled orders since `from`, paged past PostgREST's 1000-row cap. */
async function statOrders(from: string) {
  const db = supabaseAdmin();
  const rows: StatOrder[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await db
      .from("orders")
      .select("created_at, origin, price_type, subtotal, discount, total, seller_id, branch_id, order_items(product_name, quantity, unit_price, unit_cost)")
      .neq("status", "cancelado")
      .gte("created_at", from)
      .order("created_at")
      .range(i, i + 999);
    if (error) throw error;
    rows.push(...(data as unknown as StatOrder[]));
    if (data.length < 1000) return rows;
  }
}

export default async function ResumenPage({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff();
  if (staff.role === "vendedor") return <SellerHome userId={staff.user.id} name={staff.name} />;
  const db = supabaseAdmin();
  const now = new Date();
  const dayAR = todayAR(now);
  // One round trip for everything: the queries that need another result chain onto it instead of waiting in line.
  const settingsP = getSettings();
  const periodP = searchParams.then(({ dias }): Period => PERIODS.find((p) => p === Number(dias)) ?? 30);
  const staffP = db.from("admins").select("user_id, name, active").then((r) => r); // .then runs it once; two entries below share it
  const [settings, period, today, waiting, low, history, { data: staffRows }, staffName, { data: shiftTemplate }, { data: shiftChanges }, branches, { count: newCount }] = await Promise.all([
    settingsP,
    periodP,
    db.from("orders").select("id, number, status, origin, created_at, subtotal, total, price_type, order_items(quantity)").gte("created_at", startOfTodayAR(now)).order("created_at"),
    db
      .from("orders")
      .select("id, number, status, origin, created_at, subtotal, total, price_type, order_items(quantity), contact_name, contact_city, customers(name, city)")
      .eq("status", "nuevo")
      .order("created_at")
      .limit(8),
    settingsP.then((st) =>
      db
        .from("variants")
        .select("id, color, size, stock, products!inner(name, active)")
        .eq("products.active", true)
        .lte("stock", st.low_stock_threshold)
        .order("stock")
        .limit(8),
    ),
    periodP.then((p) => statOrders(statsFrom(p, now))),
    staffP,
    staffP.then(({ data }) => staffNames((data ?? []) as { user_id: string; name: string }[])),
    db.from("shift_template").select("user_id, weekday"),
    db.from("shift_changes").select("day, user_id, works, arrived_at, left_at, note").eq("day", dayAR),
    getBranches(),
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "nuevo"),
  ]);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const onShift = (staffRows ?? [])
    .filter((a) => a.active)
    .map((a) => ({ name: staffName.get(a.user_id as string)!, cell: resolveCell(a.user_id as string, dayAR, (shiftTemplate ?? []) as TemplateRow[], (shiftChanges ?? []) as ChangeRow[]) }))
    .filter((p) => p.cell.works)
    .map((p) => {
      if (!p.cell.arrivedAt && !p.cell.leftAt) return p.name;
      const t = cellTimes(p.cell, hoursOf(weekdayOf(dayAR), settings));
      return `${p.name} (${shortHour(t.from)} a ${shortHour(t.to)})`;
    });
  const shiftLabel = !opensOn(weekdayOf(dayAR), settings) ? "Hoy cierra" : onShift.length ? `Atienden: ${onShift.join(", ")}` : (shiftTemplate ?? []).length ? "Hoy no hay nadie en el turno" : null;
  const stats = buildStats(history, period, now);
  const dayOrders = (today.data ?? []) as unknown as DayOrder[];
  const sold = dayOrders.filter((o) => o.status !== "cancelado");
  const sales = sold.reduce((n, o) => n + o.total, 0);
  const pieces = sold.reduce((n, o) => n + qty(o), 0);
  const wholesalePieces = sold.filter((o) => o.price_type === "mayorista").reduce((n, o) => n + qty(o), 0);
  const waitingOrders = (waiting.data ?? []) as unknown as Waiting[];
  const lowStock = (low.data ?? []) as unknown as Low[];
  const rawDate = now.toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "long", day: "numeric", month: "long" });
  const dateLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resumen"
        sub={
          <>
            {dateLabel}
            {shiftLabel && (
              <>
                {" · "}
                <Link href="/admin/turnos" className="hover:text-tinta hover:underline">
                  {shiftLabel}
                </Link>
              </>
            )}
          </>
        }
        action={
          <Link href="/admin/pos" className={primaryButton}>
            <Plus size={16} aria-hidden /> Nueva venta en el local
          </Link>
        }
      />

      <DayHorizon orders={dayOrders} now={now} />

      <section className={`${panelBox} grid gap-6 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-linea`} aria-label="Cifras de hoy">
        <Link href="/admin/pedidos?estado=nuevo" className="group sm:pr-6">
          <p className="text-sm font-medium text-tinta-2 group-hover:text-tinta">Pedidos nuevos</p>
          <p className={`mt-2 text-6xl font-extrabold leading-none tracking-tighter [font-variant-numeric:proportional-nums] ${newCount ? "text-flor-fuerte" : ""}`}>{newCount ?? 0}</p>
          <p className="mt-2 text-sm text-tinta-2">{waitingOrders[0] ? `El más antiguo ${hoursAgo(waitingOrders[0].created_at, now)} · #${waitingOrders[0].number}` : "Nada pendiente"}</p>
        </Link>
        <div className="sm:px-6">
          <p className="text-sm font-medium text-tinta-2">Ventas de hoy</p>
          <p className="mt-3 text-4xl font-bold leading-none tracking-tight [font-variant-numeric:proportional-nums]">{formatARS(sales)}</p>
          <p className="mt-2 text-sm text-tinta-2">
            {sold.filter((o) => o.origin === "web").length} web · {sold.filter((o) => o.origin === "local").length} local
          </p>
        </div>
        <div className="sm:pl-6">
          <p className="text-sm font-medium text-tinta-2">Prendas vendidas</p>
          <p className="mt-3 text-4xl font-bold leading-none tracking-tight [font-variant-numeric:proportional-nums]">{pieces}</p>
          <p className="mt-2 text-sm text-tinta-2">{wholesalePieces} a precio mayorista</p>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className={`${panelBox} !p-0`} aria-labelledby="esperan">
          <div className="flex items-baseline justify-between px-5 pt-5 md:px-6">
            <h2 id="esperan" className="font-semibold">Pedidos que esperan</h2>
            <Link href="/admin/pedidos?estado=nuevo" className="text-sm text-tinta-2 underline hover:text-tinta">
              Ver todos
            </Link>
          </div>
          {waitingOrders.length === 0 ? (
            <Empty>No hay pedidos nuevos. Cuando entre uno por la web, aparece acá.</Empty>
          ) : (
            <ul className="mt-2 divide-y divide-linea">
              {waitingOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/pedidos/${o.id}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-5 py-3 transition-colors hover:bg-niebla md:px-6">
                    <span className="text-sm font-bold">#{o.number}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{o.contact_name ?? o.customers?.name ?? "Sin nombre"}</span>
                      <span className="block truncate text-xs text-tinta-2">
                        {o.contact_city ?? o.customers?.city ?? "—"} · {qty(o)} prendas · {hoursAgo(o.created_at, now)}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold">{formatARS(o.total)}</span>
                      <StatusPill status={o.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${panelBox} !p-0`} aria-labelledby="pocostock">
          <div className="flex items-baseline justify-between px-5 pt-5 md:px-6">
            <h2 id="pocostock" className="font-semibold">Se está terminando</h2>
            <Link href="/admin/stock?bajo=1" className="text-sm text-tinta-2 underline hover:text-tinta">
              Ir a stock
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <Empty>Todo con stock por encima de {settings.low_stock_threshold}.</Empty>
          ) : (
            <ul className="mt-2 divide-y divide-linea text-sm">
              {lowStock.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-5 py-3 md:px-6">
                  <span className="min-w-0 truncate">
                    {v.products.name} <span className="text-tinta-2">· {v.color} · {v.size}</span>
                  </span>
                  <span className={`text-base font-bold ${v.stock === 0 ? "text-error" : "text-flor-texto"}`}>{v.stock === 0 ? "Agotado" : v.stock}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="negocio" className="space-y-5 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-linea">
          <h2 id="negocio" className="pb-2.5 text-xl font-semibold">Cómo viene el negocio</h2>
          <nav aria-label="Período" className="flex gap-5">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={p === 30 ? "/admin" : `/admin?dias=${p}`}
                scroll={false}
                aria-current={p === period ? "page" : undefined}
                className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${p === period ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:text-tinta"}`}
              >
                {p} días
              </Link>
            ))}
          </nav>
        </div>

        <section className={panelBox} aria-labelledby="ventas">
          <h3 id="ventas" className="sr-only">Ventas por día</h3>
          <SalesChart daily={stats.daily} total={stats.total} prevTotal={stats.prevTotal} orders={stats.orders} />
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className={panelBox} aria-labelledby="top">
            <h3 id="top" className="mb-4 font-semibold">
              Más vendidos <span className="font-normal text-tinta-2">· prendas</span>
            </h3>
            <TopProducts top={stats.top} />
          </section>
          <section className={panelBox} aria-labelledby="precio">
            <h3 id="precio" className="mb-4 font-semibold">Mayorista y minorista</h3>
            <PriceSplit mayorista={stats.mayorista} minorista={stats.minorista} />
          </section>
        </div>

        <section className={panelBox} aria-labelledby="ganancia">
          <h3 id="ganancia" className="mb-3 font-semibold">Ganancia</h3>
          {stats.profit.sales > 0 ? (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-2xl font-semibold tabular-nums">{formatARS(stats.profit.profit)}</span>
              <span className="text-sm text-tinta-2 tabular-nums">
                margen {Math.round((stats.profit.profit / stats.profit.sales) * 100)}% sobre {formatARS(stats.profit.sales)} vendidos (sin envío)
              </span>
            </p>
          ) : (
            <p className="text-sm text-tinta-2">Todavía no hay ventas con costo cargado en este período.</p>
          )}
          {stats.profit.missing > 0 && (
            <p className="mt-2 text-sm text-tinta-2">
              {stats.profit.missing} {stats.profit.missing === 1 ? "venta queda" : "ventas quedan"} afuera porque tienen prendas sin costo. Cargalo en cada{" "}
              <Link href="/admin/productos" className="underline">producto</Link>; cuenta desde las ventas siguientes.
            </p>
          )}
        </section>

        {(stats.bySeller.length > 0 || stats.byBranch.length > 1) && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {stats.byBranch.length > 1 && <RankedSales id="sucursales" title="Ventas del local por sucursal" rows={stats.byBranch} nameOf={(id) => branchName.get(id) ?? "Sucursal borrada"} />}
            {stats.bySeller.length > 0 && <RankedSales id="vendedores" title="Ventas del local por vendedor" rows={stats.bySeller} nameOf={(id) => staffName.get(id) ?? "Ex empleado"} />}
          </div>
        )}

        <section className={panelBox} aria-labelledby="horas">
          <h3 id="horas" className="mb-1 font-semibold">Días y horas fuertes</h3>
          <HourHeat heat={stats.heat} />
        </section>
      </section>
    </div>
  );
}

/** Horizontal bars of counter sales (per seller or per branch), longest first. */
function RankedSales({ id, title, rows, nameOf }: { id: string; title: string; rows: { id: string; amount: number; sales: number }[]; nameOf: (id: string) => string }) {
  return (
    <section className={panelBox} aria-labelledby={id}>
      <h3 id={id} className="mb-4 font-semibold">
        {title}
      </h3>
      <ol className="space-y-3">
        {rows.map((s) => (
          <li key={s.id} className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 text-sm">
            <span className="truncate">{nameOf(s.id)}</span>
            <span className="flex items-center gap-2">
              <span className="h-4 rounded-r-[4px] bg-hoja" style={{ width: `${Math.max(2, (s.amount / rows[0].amount) * 75)}%` }} />
              <span className="whitespace-nowrap text-xs font-semibold tabular-nums">{formatARS(s.amount)}</span>
              <span className="whitespace-nowrap text-xs text-tinta-2">
                · {s.sales} {s.sales === 1 ? "venta" : "ventas"}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
