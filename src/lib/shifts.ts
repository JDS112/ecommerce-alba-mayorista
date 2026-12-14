// Turnos: a fixed week (shift_template) plus one-day changes (shift_changes).
// See supabase/migrations/0008_shifts.sql and 0011_shift_times.sql.

export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

/** Opening hours from Configuración ("HH:MM"). Sundays only when `sundays` is on. */
export type OpeningHours = {
  weekday_open: string;
  weekday_close: string;
  saturday_open: string;
  saturday_close: string;
  sundays: boolean;
  sunday_open: string;
  sunday_close: string;
};
export const hoursOf = (weekday: number, h: OpeningHours) =>
  weekday === 6
    ? { from: h.sunday_open, to: h.sunday_close }
    : weekday === 5
      ? { from: h.saturday_open, to: h.saturday_close }
      : { from: h.weekday_open, to: h.weekday_close };
/** Is the shop open on this weekday (0 = lunes … 6 = domingo)? */
export const opensOn = (weekday: number, h: OpeningHours) => weekday < 6 || h.sundays;
/** "8" for 08:00, "13:30" for 13:30. */
export const shortHour = (t: string) => t.replace(/^0(?=\d)/, "").replace(/:00$/, "");
/** "Lunes a viernes de 8 a 17, sábados de 8 a 15" (+ ", domingos de 9 a 13" when open). */
export const hoursLabel = (h: OpeningHours) =>
  `Lunes a viernes de ${shortHour(h.weekday_open)} a ${shortHour(h.weekday_close)}, sábados de ${shortHour(h.saturday_open)} a ${shortHour(h.saturday_close)}` +
  (h.sundays ? `, domingos de ${shortHour(h.sunday_open)} a ${shortHour(h.sunday_close)}` : "");

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** "2 h", "1:30 h", "45 min" */
export const durationLabel = (min: number) => (min === 0 ? "0 h" : min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")} h` : `${min / 60} h`);

export type TemplateRow = { user_id: string; weekday: number };
export type ChangeRow = { day: string; user_id: string; works: boolean; arrived_at: string | null; left_at: string | null; note: string | null };
export type Cell = {
  day: string;
  works: boolean;
  inTemplate: boolean;
  changed: boolean;
  /** Real arrival / leaving time when it differs from opening hours ("HH:MM"). */
  arrivedAt: string | null;
  leftAt: string | null;
  note: string | null;
};

const toDate = (day: string) => new Date(`${day}T12:00:00Z`);
export const addDays = (day: string, n: number) => new Date(toDate(day).getTime() + n * 86_400_000).toISOString().slice(0, 10);
/** 0 = lunes … 6 = domingo */
export const weekdayOf = (day: string) => (toDate(day).getUTCDay() + 6) % 7;
export const mondayOf = (day: string) => addDays(day, -weekdayOf(day));
/** Today's date in Argentina (UTC-3, no DST). */
export const todayAR = (now = new Date()) => new Date(now.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDate(s).getTime()) && toDate(s).toISOString().startsWith(s);

/** What a day looks like for one person: the template unless that day has a change. */
export function resolveCell(userId: string, day: string, template: TemplateRow[], changes: ChangeRow[]): Cell {
  const inTemplate = template.some((t) => t.user_id === userId && t.weekday === weekdayOf(day));
  const c = changes.find((x) => x.user_id === userId && x.day === day);
  if (!c) return { day, works: inTemplate, inTemplate, changed: false, arrivedAt: null, leftAt: null, note: null };
  const hhmm = (t: string | null) => (c.works && t ? t.slice(0, 5) : null);
  return { day, works: c.works, inTemplate, changed: true, arrivedAt: hhmm(c.arrived_at), leftAt: hhmm(c.left_at), note: c.note };
}

/**
 * Real hours of a worked day against the shop's hours for that day.
 * extra: came before opening + stayed after closing. short: arrived late + left early.
 */
export function cellTimes(cell: Cell, hours: { from: string; to: string }) {
  const from = cell.arrivedAt ?? hours.from;
  const to = cell.leftAt ?? hours.to;
  if (!cell.works) return { from, to, worked: 0, extra: 0, late: 0, early: 0 };
  const [f, t, o, c] = [minutes(from), minutes(to), minutes(hours.from), minutes(hours.to)];
  return {
    from,
    to,
    worked: Math.max(0, t - f),
    extra: Math.max(0, o - f) + Math.max(0, t - c),
    late: Math.max(0, f - o),
    early: Math.max(0, c - t),
  };
}

/** The week that starts on `monday` (Monday to Saturday, plus Sunday when the shop opens), one row per person with weekly totals. */
export function buildWeek(staff: { id: string }[], monday: string, template: TemplateRow[], changes: ChangeRow[], hours: OpeningHours) {
  const days = WEEKDAYS.flatMap((label, i) => (opensOn(i, hours) ? [{ day: addDays(monday, i), label, hours: hoursOf(i, hours) }] : []));
  return {
    days,
    rows: staff.map((s) => {
      const cells = days.map((d) => resolveCell(s.id, d.day, template, changes));
      const times = cells.map((c, i) => cellTimes(c, days[i].hours));
      const sum = (k: "worked" | "extra" | "late" | "early") => times.reduce((n, t) => n + t[k], 0);
      return { id: s.id, cells, total: { worked: sum("worked"), extra: sum("extra"), short: sum("late") + sum("early") } };
    }),
  };
}
