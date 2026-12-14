"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, StickyNote } from "lucide-react";
import { addDays, cellTimes, durationLabel, mondayOf, shortHour, WEEKDAYS, type Cell, type TemplateRow } from "@/lib/shifts";
import { inputClass, panelBox } from "@/components/admin/ui";
import { clearChangeAction, saveChangeAction, setTemplateAction, type ShiftResult } from "./actions";

type Day = { day: string; label: string; hours: { from: string; to: string } };
type Person = { id: string; name: string };
type Row = { id: string; cells: Cell[]; total: { worked: number; extra: number; short: number } };

const short = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC", ...opts });
const hour = shortHour;

/** Second line of a worked day: what was different from the shop's hours. */
function dayTag(c: Cell, t: ReturnType<typeof cellTimes>) {
  const short = t.late + t.early;
  if (t.extra && short) return `+${durationLabel(t.extra)} / −${durationLabel(short)}`;
  if (t.extra) return `+${durationLabel(t.extra)} extra`;
  if (t.late && t.early) return "Tarde y salió antes";
  if (t.late) return "Llegó tarde";
  if (t.early) return "Salió antes";
  return c.changed && !c.inTemplate ? "Cubre" : "Va";
}

export function ShiftBoard({
  monday,
  today,
  people,
  days,
  rows,
  template,
  sundays,
}: {
  monday: string;
  today: string;
  people: Person[];
  days: Day[];
  rows: Row[];
  template: TemplateRow[];
  sundays: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [sel, setSel] = useState<{ person: string; day: string } | null>(null);
  const run = (fn: () => Promise<ShiftResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return setError(r.error);
      setError("");
      after?.();
      router.refresh();
    });

  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const selected = sel && rows.find((r) => r.id === sel.person)?.cells.find((c) => c.day === sel.day);
  const selDay = sel && days.find((d) => d.day === sel.day);
  const thisWeek = monday === mondayOf(today);

  if (people.length === 0) {
    return (
      <p className={`${panelBox} text-sm text-tinta-2`}>
        Todavía no hay nadie en el equipo. Sumá a tus vendedores en <Link href="/admin/empleados" className="font-medium text-hoja underline">Empleados</Link> y después armá la semana acá.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <section className={`${panelBox} !p-0`} aria-labelledby="semana">
        <div className="flex flex-wrap items-center gap-3 px-5 pt-5 md:px-6">
          <h2 id="semana" className="mr-auto font-semibold">
            Semana del {short(monday, { day: "numeric" })} al {short(days[days.length - 1].day, { day: "numeric", month: "long" })}
          </h2>
          {!thisWeek && (
            <Link href="/admin/turnos" className="text-sm font-medium text-hoja hover:underline">
              Esta semana
            </Link>
          )}
          <div className="flex">
            <Link href={`/admin/turnos?semana=${addDays(monday, -7)}`} aria-label="Semana anterior" className="rounded-l-md border border-linea p-2 hover:bg-niebla">
              <ChevronLeft size={16} aria-hidden />
            </Link>
            <Link href={`/admin/turnos?semana=${addDays(monday, 7)}`} aria-label="Semana siguiente" className="-ml-px rounded-r-md border border-linea p-2 hover:bg-niebla">
              <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto px-5 pb-5 md:px-6">
          <table className={`w-full ${sundays ? "min-w-[52rem]" : "min-w-[44rem]"} table-fixed border-separate border-spacing-1 text-sm`}>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-28 bg-white text-left text-xs font-medium text-tinta-2 sm:w-40">
                  <span className="sr-only">Persona</span>
                </th>
                {days.map((d) => (
                  <th key={d.day} scope="col" className={`rounded-md px-2 py-1.5 text-left font-medium ${d.day === today ? "bg-noche text-white" : ""}`}>
                    <span className="block">
                      {d.label.slice(0, 3)} {short(d.day, { day: "numeric" })}
                    </span>
                    <span className={`block text-xs font-normal ${d.day === today ? "text-noche-texto" : "text-tinta-2"}`}>
                      {hour(d.hours.from)} a {hour(d.hours.to)} h
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row" className="sticky left-0 z-10 bg-white pr-2 text-left font-medium">
                    <span className="block truncate">{name(r.id)}</span>
                    <span className="block text-xs font-normal text-tinta-2 tabular-nums">
                      {durationLabel(r.total.worked)}
                      {r.total.extra > 0 && <span className="text-hoja"> · +{durationLabel(r.total.extra)}</span>}
                      {r.total.short > 0 && <> · −{durationLabel(r.total.short)}</>}
                    </span>
                  </th>
                  {r.cells.map((c, i) => {
                    const on = sel?.person === r.id && sel.day === c.day;
                    const t = cellTimes(c, days[i].hours);
                    return (
                      <td key={c.day} className="p-0">
                        <button
                          type="button"
                          onClick={() => setSel(on ? null : { person: r.id, day: c.day })}
                          aria-pressed={on}
                          aria-label={`${name(r.id)}, ${days[i].label} ${short(c.day, { day: "numeric" })}: ${c.works ? `de ${t.from} a ${t.to}, ${dayTag(c, t).toLowerCase()}` : "no va"}${c.changed ? ", cambio del día" : ""}`}
                          className={`flex h-16 w-full flex-col justify-center rounded-md px-2.5 text-left transition-colors ${
                            c.works ? "bg-dia hover:bg-[#bcdcd8]" : "border border-dashed border-linea hover:border-borde"
                          } ${on ? "outline-2 outline-offset-1 outline-noche" : ""}`}
                        >
                          {c.works ? (
                            <>
                              <span className="font-semibold tabular-nums">
                                {hour(t.from)} a {hour(t.to)} h
                              </span>
                              <span className={`flex items-center gap-1 text-xs ${t.extra ? "text-hoja" : "text-tinta-2"}`}>
                                <span className="truncate">{dayTag(c, t)}</span>
                                {c.note && <StickyNote size={12} aria-label="Tiene nota" className="ml-auto" />}
                              </span>
                            </>
                          ) : (
                            <span className="flex items-center gap-1 text-xs text-tinta-2">
                              {c.changed ? "Franco" : "—"}
                              {c.note && <StickyNote size={12} aria-label="Tiene nota" className="ml-auto" />}
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <th scope="row" className="sticky left-0 z-10 bg-white pt-1 text-left text-xs font-medium text-tinta-2">
                  Atienden
                </th>
                {days.map((d, i) => {
                  const n = rows.filter((r) => r.cells[i].works).length;
                  return (
                    <td key={d.day} className={`px-2.5 pt-1 text-xs tabular-nums ${n ? "text-tinta-2" : "font-semibold text-flor-texto"}`}>
                      {n ? `${n} ${n === 1 ? "persona" : "personas"}` : "Nadie"}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>

        {error && (
          <p role="alert" className="mx-5 mb-5 rounded-md bg-error-suave px-3 py-2 text-sm text-error md:mx-6">
            {error}
          </p>
        )}

        {sel && selected && selDay && (
          <DayEditor
            key={`${sel.person}-${sel.day}`}
            title={`${selDay.label} ${short(sel.day, { day: "numeric", month: "long" })} · ${name(sel.person)}`}
            cell={selected}
            hours={selDay.hours}
            pending={pending}
            onSave={(v) => run(() => saveChangeAction({ day: sel.day, userId: sel.person, ...v }), () => setSel(null))}
            onReset={() => run(() => clearChangeAction(sel.day, sel.person), () => setSel(null))}
            onClose={() => setSel(null)}
          />
        )}
        {!sel && <p className="border-t border-linea px-5 py-3 text-xs text-tinta-2 md:px-6">Tocá un día para anotar un franco, un reemplazo, una llegada tarde o horas extra. Lo demás sale de la semana fija. Al lado de cada nombre: horas de la semana, extra (+) y llegadas tarde o salidas antes (−).</p>}
      </section>

      <section className={panelBox} aria-labelledby="fija">
        <h2 id="fija" className="font-semibold">
          Semana fija
        </h2>
        <p className="mt-1 text-sm text-tinta-2">Se repite todas las semanas. Los cambios de un día puntual se anotan arriba y no la modifican.</p>
        <div className="mt-4 overflow-x-auto">
          <table className={`w-full ${sundays ? "min-w-[40rem]" : "min-w-[36rem]"} table-fixed text-sm`}>
            <thead>
              <tr className="text-xs text-tinta-2">
                <th scope="col" className="sticky left-0 z-10 w-28 bg-white pb-2 text-left font-medium sm:w-40">
                  <span className="sr-only">Persona</span>
                </th>
                {WEEKDAYS.slice(0, sundays ? 7 : 6).map((w) => (
                  <th key={w} scope="col" className="pb-2 font-medium">
                    {w.slice(0, 3)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {people.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="sticky left-0 z-10 truncate bg-white py-2.5 pr-2 text-left font-medium">
                    {p.name}
                  </th>
                  {WEEKDAYS.slice(0, sundays ? 7 : 6).map((w, wd) => {
                    const on = template.some((t) => t.user_id === p.id && t.weekday === wd);
                    return (
                      <td key={w} className="py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={pending}
                          onChange={() => run(() => setTemplateAction(p.id, wd, !on))}
                          aria-label={`${p.name} va los ${w.toLowerCase()}${w.endsWith("s") ? "" : "s"}`}
                          className="size-5 cursor-pointer disabled:cursor-wait"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

type Choice = "va" | "otro" | "no";

function DayEditor({
  title,
  cell,
  hours,
  pending,
  onSave,
  onReset,
  onClose,
}: {
  title: string;
  cell: Cell;
  hours: { from: string; to: string };
  pending: boolean;
  onSave: (v: { works: boolean; arrivedAt: string | null; leftAt: string | null; note: string }) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<Choice>(!cell.works ? "no" : cell.arrivedAt || cell.leftAt ? "otro" : "va");
  const [arrivedAt, setArrivedAt] = useState(cell.arrivedAt ?? hours.from);
  const [leftAt, setLeftAt] = useState(cell.leftAt ?? hours.to);
  const t = cellTimes({ ...cell, works: true, arrivedAt, leftAt }, hours);
  const [note, setNote] = useState(cell.note ?? "");
  const options: [Choice, string][] = [
    ["va", `Va todo el día (${hour(hours.from)} a ${hour(hours.to)} h)`],
    ["otro", "Otro horario (tarde, salió antes, horas extra)"],
    ["no", "No va (franco, falta)"],
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const other = choice === "otro";
        onSave({ works: choice !== "no", arrivedAt: other ? arrivedAt : null, leftAt: other ? leftAt : null, note });
      }}
      className="space-y-4 border-t border-linea bg-niebla/60 px-5 py-5 md:px-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-xs text-tinta-2">
          En la semana fija: {cell.inTemplate ? "va" : "no va"}
          {cell.changed && " · este día tiene un cambio"}
        </p>
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Ese día</legend>
        {options.map(([value, label]) => (
          <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm ${choice === value ? "border-noche" : "border-linea hover:border-borde"}`}>
            <input type="radio" name="dia" checked={choice === value} onChange={() => setChoice(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-4">
        {choice === "otro" && (
          <div>
            <div className="flex gap-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Entró</span>
                <input type="time" required step={900} value={arrivedAt} onChange={(e) => setArrivedAt(e.target.value)} className={`${inputClass} w-32`} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Salió</span>
                <input type="time" required step={900} value={leftAt} onChange={(e) => setLeftAt(e.target.value)} className={`${inputClass} w-32`} />
              </label>
            </div>
            <p className="mt-1.5 text-xs text-tinta-2 tabular-nums" aria-live="polite">
              {arrivedAt && leftAt && arrivedAt < leftAt
                ? [durationLabel(t.worked), t.extra && `+${durationLabel(t.extra)} extra`, t.late && `llegó ${durationLabel(t.late)} tarde`, t.early && `salió ${durationLabel(t.early)} antes`].filter(Boolean).join(" · ")
                : "La entrada tiene que ser antes de la salida."}
            </p>
          </div>
        )}
        <label className="block min-w-60 flex-1">
          <span className="mb-1.5 block text-sm font-medium">
            Nota <span className="font-normal text-tinta-2">(opcional)</span>
          </span>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: turno médico, inventario, cubre a Carla" className={inputClass} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="h-10 rounded-md bg-noche px-4 text-sm font-semibold text-white hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
          {pending ? "Guardando…" : "Guardar"}
        </button>
        <button type="button" onClick={onClose} className="h-10 rounded-md border border-borde bg-white px-4 text-sm font-medium hover:border-tinta-2">
          Cancelar
        </button>
        {cell.changed && (
          <button type="button" disabled={pending} onClick={onReset} className="ml-auto text-sm font-medium text-hoja hover:underline disabled:opacity-50">
            Volver a la semana fija
          </button>
        )}
      </div>
    </form>
  );
}
