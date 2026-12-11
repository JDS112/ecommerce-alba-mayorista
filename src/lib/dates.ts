/** Start of today in Argentina (UTC-3, no DST) as an ISO timestamp. */
export function startOfTodayAR(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(now);
  return new Date(`${day}T00:00:00-03:00`).toISOString();
}

export const formatDateTimeAR = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short" });
