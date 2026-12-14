"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { formatARS } from "@/lib/format";
import type { DayTotal, Seller, Split } from "@/lib/stats";

const compact = new Intl.NumberFormat("es-AR", { notation: "compact", maximumFractionDigits: 1 });
const money = (n: number) => `$ ${compact.format(n)}`;
const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC", ...opts });
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** Axis top whose half is also a round amount, so both gridlines read clean. */
function niceMax(max: number) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 3, 4, 5, 6, 8, 10].find((m) => m * pow >= max) ?? 10) * pow;
}

function Swatch({ className }: { className: string }) {
  return <span aria-hidden className={`inline-block size-2.5 rounded-[2px] ${className}`} />;
}

function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="w-fit cursor-pointer text-tinta-2 hover:text-tinta">Ver como tabla</summary>
      <div className="mt-2 max-h-72 overflow-auto">
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-white text-xs text-tinta-2">
            <tr>
              {head.map((h, i) => (
                <th key={h} className={`py-1.5 font-medium ${i ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-linea tabular-nums">
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className={`py-1.5 ${j ? "text-right" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Stacked columns per day: web at the base in hoja, local on top in the muted ink. */
export function SalesChart({ daily, total, prevTotal, orders }: { daily: DayTotal[]; total: number; prevTotal: number; orders: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(...daily.map((d) => d.web + d.local)));
  const change = prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;
  const web = daily.reduce((n, d) => n + d.web, 0);
  const h = hover === null ? null : daily[hover];
  const ticks = [0, 0.5, 1];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm text-tinta-2">Vendido en el período</p>
          <p className="mt-1 text-4xl font-bold tracking-tight [font-variant-numeric:proportional-nums]">{formatARS(total)}</p>
          <p className="mt-1 text-sm text-tinta-2">
            {change !== null && (
              <>
                <span className="inline-flex items-center align-bottom font-semibold text-tinta">
                  {change >= 0 ? <ArrowUpRight size={15} aria-hidden /> : <ArrowDownRight size={15} aria-hidden />}
                  {change >= 0 ? "+" : ""}
                  {change}%
                </span>{" "}
                contra los {daily.length} días anteriores ·{" "}
              </>
            )}
            {orders} {orders === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
        <ul className="flex gap-4 text-sm" aria-label="Referencias">
          <li className="flex items-center gap-1.5">
            <Swatch className="bg-hoja" /> Web <span className="text-tinta-2">{pct(web, total)}%</span>
          </li>
          <li className="flex items-center gap-1.5">
            <Swatch className="bg-noche-tenue" /> Local <span className="text-tinta-2">{pct(total - web, total)}%</span>
          </li>
        </ul>
      </div>

      <div className="relative mt-6 grid grid-cols-[auto_1fr] gap-x-3">
        <div className="relative h-48 w-12 text-right text-[11px] text-tinta-2 tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${t * 100}%` }}>
              {t === 0 ? "0" : money(top * t)}
            </span>
          ))}
        </div>
        <div className="relative h-48" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <div key={t} aria-hidden className={`absolute inset-x-0 h-px ${t === 0 ? "bg-borde/60" : "bg-linea"}`} style={{ bottom: `${t * 100}%` }} />
          ))}
          <div role="img" aria-label={`Ventas por día de los últimos ${daily.length} días. Total ${formatARS(total)}.`} className="absolute inset-0 flex items-end justify-between gap-[2px]">
            {daily.map((d, i) => {
              const sum = d.web + d.local;
              return (
                <div key={d.day} onMouseEnter={() => setHover(i)} className={`flex h-full max-w-6 flex-1 flex-col justify-end ${hover === i ? "bg-niebla" : ""}`}>
                  {d.local > 0 && <div className="mb-[2px] rounded-t-[4px] bg-noche-tenue" style={{ height: `${(d.local / top) * 100}%` }} />}
                  {d.web > 0 && <div className={`bg-hoja ${d.local > 0 ? "" : "rounded-t-[4px]"}`} style={{ height: `${(d.web / top) * 100}%` }} />}
                  {sum === 0 && <div className="h-px bg-dia" />}
                </div>
              );
            })}
          </div>
          {h && hover !== null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 w-44 -translate-x-1/2 -translate-y-full rounded-md bg-noche px-3 py-2 text-xs text-white"
              style={{ left: `clamp(5.5rem, ${((hover + 0.5) / daily.length) * 100}%, calc(100% - 5.5rem))` }}
            >
              <p className="font-semibold">{dayLabel(h.day, { weekday: "long", day: "numeric", month: "long" })}</p>
              <p className="mt-1 flex justify-between tabular-nums">
                <span className="flex items-center gap-1.5">
                  <Swatch className="bg-hoja ring-1 ring-white/40" /> Web
                </span>
                {formatARS(h.web)}
              </p>
              <p className="flex justify-between tabular-nums">
                <span className="flex items-center gap-1.5">
                  <Swatch className="bg-noche-tenue" /> Local
                </span>
                {formatARS(h.local)}
              </p>
              <p className="mt-1 flex justify-between border-t border-white/20 pt-1 font-semibold tabular-nums">
                <span>Total</span>
                {formatARS(h.web + h.local)}
              </p>
            </div>
          )}
        </div>
        <div />
        <div aria-hidden className="mt-2 flex justify-between text-[11px] text-tinta-2">
          <span>{dayLabel(daily[0].day)}</span>
          <span>{dayLabel(daily[Math.floor(daily.length / 2)].day)}</span>
          <span>Hoy</span>
        </div>
      </div>

      <TableView
        caption="Ventas por día"
        head={["Día", "Web", "Local", "Total"]}
        rows={[...daily].reverse().map((d) => [dayLabel(d.day, { weekday: "short", day: "numeric", month: "short" }), formatARS(d.web), formatARS(d.local), formatARS(d.web + d.local)])}
      />
    </div>
  );
}

/** Horizontal bars of pieces sold per product; the count sits at the bar's tip. */
export function TopProducts({ top }: { top: Seller[] }) {
  if (!top.length) return <p className="py-8 text-center text-sm text-tinta-2">Todavía no hay ventas en este período.</p>;
  const max = top[0].pieces;
  return (
    <>
      <ol className="space-y-3">
        {top.map((s, i) => (
          <li key={s.name} title={`${s.name}: ${s.pieces} prendas · ${formatARS(s.amount)}`} className="grid grid-cols-[1.25rem_1fr] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[1.25rem_minmax(0,11rem)_1fr]">
            <span className="text-right text-xs text-tinta-2 tabular-nums">{i + 1}</span>
            <span className="truncate">{s.name}</span>
            <span className="col-start-2 flex items-center gap-2 sm:col-start-auto">
              <span className="h-4 rounded-r-[4px] bg-hoja" style={{ width: `${Math.max(2, (s.pieces / max) * 85)}%` }} />
              <span className="text-xs font-semibold tabular-nums">{s.pieces}</span>
            </span>
          </li>
        ))}
      </ol>
      <TableView caption="Más vendidos" head={["Producto", "Prendas", "Facturado"]} rows={top.map((s) => [s.name, s.pieces, formatARS(s.amount)])} />
    </>
  );
}

function SplitBar({ label, may, min, format }: { label: string; may: number; min: number; format: (n: number) => string }) {
  const whole = may + min;
  const parts = [
    { name: "Mayorista", value: may, className: "bg-noche text-white" },
    { name: "Minorista", value: min, className: "bg-dia text-tinta" },
  ].filter((p) => p.value > 0);
  return (
    <div>
      <p className="mb-1.5 flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-tinta-2 tabular-nums">{format(whole)}</span>
      </p>
      {whole === 0 ? (
        <div className="h-7 rounded-[4px] bg-niebla" />
      ) : (
        <div role="img" aria-label={`${label}: ${parts.map((p) => `${p.name} ${format(p.value)}, ${pct(p.value, whole)}%`).join("; ")}`} className="flex h-7 gap-[2px]">
          {parts.map((p) => (
            <div
              key={p.name}
              title={`${p.name}: ${format(p.value)} (${pct(p.value, whole)}%)`}
              className={`flex items-center rounded-[4px] px-2 text-xs font-semibold tabular-nums ${p.className}`}
              style={{ width: `${(p.value / whole) * 100}%` }}
            >
              {p.value / whole >= 0.12 && `${pct(p.value, whole)}%`}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Two tall segmented bars: how much of the pieces and of the money goes out at the wholesale price. */
export function PriceSplit({ mayorista, minorista }: { mayorista: Split; minorista: Split }) {
  return (
    <div className="space-y-5">
      <SplitBar label="Prendas" may={mayorista.pieces} min={minorista.pieces} format={(n) => `${n.toLocaleString("es-AR")} ${n === 1 ? "prenda" : "prendas"}`} />
      <SplitBar label="Facturado (sin envío)" may={mayorista.amount} min={minorista.amount} format={formatARS} />
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Referencias">
        <li className="flex items-center gap-1.5">
          <Swatch className="bg-noche" /> Mayorista <span className="text-tinta-2 tabular-nums">· {formatARS(mayorista.amount)}</span>
        </li>
        <li className="flex items-center gap-1.5">
          <Swatch className="bg-dia" /> Minorista <span className="text-tinta-2 tabular-nums">· {formatARS(minorista.amount)}</span>
        </li>
      </ul>
    </div>
  );
}

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
// One hue, light to dark: the niebla ground up to the logo's ink.
const RAMP = ["bg-niebla", "bg-dia", "bg-[#8fbab5]", "bg-hoja", "bg-noche"];

/** Weekday × hour grid of orders, so the busy hours read at a glance. */
export function HourHeat({ heat }: { heat: number[][] }) {
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const max = Math.max(...heat.flat());
  const step = (n: number) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor(((n - 1) / Math.max(1, max - 1)) * 3.999)));
  let peak = { d: 0, h: 0, n: 0 };
  heat.forEach((row, d) => row.forEach((n, h) => n > peak.n && (peak = { d, h, n })));
  const shown = hover ?? (peak.n ? peak : null);
  const busy = Array.from({ length: 24 }, (_, h) => h).filter((h) => heat.some((row) => row[h] > 0));
  const from = Math.min(9, ...busy);
  const hours = Array.from({ length: Math.max(21, ...busy) - from + 1 }, (_, i) => from + i);

  return (
    <div>
      <p className="min-h-5 text-sm text-tinta-2" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-tinta">
              {WEEKDAYS[shown.d]} de {shown.h} a {shown.h + 1} h
            </span>{" "}
            · {heat[shown.d][shown.h]} {heat[shown.d][shown.h] === 1 ? "pedido" : "pedidos"}
            {!hover && " · la franja con más movimiento"}
          </>
        ) : (
          "Todavía no hay pedidos en este período."
        )}
      </p>
      <div className="mt-4 overflow-x-auto">
        <div
          role="img"
          aria-label="Pedidos por día de la semana y hora"
          className="grid gap-[2px]"
          style={{ gridTemplateColumns: `2.75rem repeat(${hours.length}, minmax(0.9rem, 1fr))` }}
          onMouseLeave={() => setHover(null)}
        >
          {heat.map((row, d) => [
            <span key={`l${d}`} className="text-xs leading-5 text-tinta-2">
              {WEEKDAYS[d].slice(0, 3)}
            </span>,
            ...hours.map((h) => (
              <span
                key={`${d}-${h}`}
                onMouseEnter={() => setHover({ d, h })}
                className={`h-5 rounded-[2px] ${RAMP[step(row[h])]} ${hover?.d === d && hover.h === h ? "outline-2 outline-offset-1 outline-tinta" : ""}`}
              />
            )),
          ])}
          <span />
          {hours.map((h) => (
            <span key={`h${h}`} aria-hidden className="whitespace-nowrap pt-1 text-center text-[10px] text-tinta-2 tabular-nums">
              {h % 3 === 0 ? `${h} h` : ""}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs text-tinta-2" aria-hidden>
        Menos
        {RAMP.map((c) => (
          <span key={c} className={`size-3 rounded-[2px] ${c}`} />
        ))}
        Más
      </div>
      <TableView
        caption="Pedidos por día y hora"
        head={["Día", "Pedidos", "Hora más fuerte"]}
        rows={heat.map((row, d) => {
          const best = row.indexOf(Math.max(...row));
          const sum = row.reduce((a, b) => a + b, 0);
          return [WEEKDAYS[d], sum, sum ? `${best} a ${best + 1} h` : "—"];
        })}
      />
    </div>
  );
}
