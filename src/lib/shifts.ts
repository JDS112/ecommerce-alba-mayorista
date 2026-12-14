// Turnos: a fixed week (shift_template) plus one-day changes (shift_changes). See supabase/migrations/0008_shifts.sql.

export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;

/** Opening hours. shortcut: fixed here as the owner gave them; move to settings if they ever change often. */
export const hoursOf = (weekday: number) => (weekday === 5 ? { from: "08:00", to: "15:00" } : { from: "08:00", to: "17:00" });

export type TemplateRow = { user_id: string; weekday: number };
export type ChangeRow = { day: string; user_id: string; works: boolean; left_at: string | null; note: string | null };
export type Cell = { day: string; works: boolean; inTemplate: boolean; changed: boolean; leftAt: string | null; note: string | null };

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
  if (!c) return { day, works: inTemplate, inTemplate, changed: false, leftAt: null, note: null };
  return { day, works: c.works, inTemplate, changed: true, leftAt: c.works && c.left_at ? c.left_at.slice(0, 5) : null, note: c.note };
}

/** Monday to Saturday of the week that starts on `monday`, one row per person. */
export function buildWeek(staff: { id: string }[], monday: string, template: TemplateRow[], changes: ChangeRow[]) {
  const days = WEEKDAYS.map((label, i) => ({ day: addDays(monday, i), label, hours: hoursOf(i) }));
  return { days, rows: staff.map((s) => ({ id: s.id, cells: days.map((d) => resolveCell(s.id, d.day, template, changes)) })) };
}
