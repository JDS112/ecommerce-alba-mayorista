/** Start of today in Argentina (UTC-3, no DST) as an ISO timestamp. */
export function startOfTodayAR(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(now);
  return new Date(`${day}T00:00:00-03:00`).toISOString();
}

export const formatDateTimeAR = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" });

/** Minutes since midnight in Argentina (UTC-3, no DST) — positions marks on the day's horizon. */
export function minutesOfDayAR(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function hoursAgo(iso: string, now = new Date()) {
  const min = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}
