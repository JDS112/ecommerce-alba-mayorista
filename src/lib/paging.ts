/** Rows per page in the admin lists. */
export const PER_PAGE = 50;

/** The ?p= page number: a whole number ≥ 1, anything else is page 1. */
export function pageParam(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isSafeInteger(n) && n > 1 ? n : 1;
}

/** One page of an in-memory list. */
export function pageSlice<T>(rows: T[], page: number, per = PER_PAGE): T[] {
  return rows.slice((page - 1) * per, page * per);
}

/** Last page number for this many rows (page 1 even when empty). */
export function lastPage(total: number, per = PER_PAGE): number {
  return Math.max(1, Math.ceil(total / per));
}
