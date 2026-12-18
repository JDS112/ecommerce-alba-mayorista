// Cuenta corriente (supabase/migrations/0014_payments.sql). Positive balance = the customer owes.

export const PAYMENT_METHODS = [
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number][0];
// tarjeta and otro only appear on sales and payments recorded before 0014.
export const METHOD_LABEL: Record<string, string> = { ...Object.fromEntries(PAYMENT_METHODS), tarjeta: "Tarjeta", otro: "Otro" };

/** A web order still 'nuevo' isn't confirmed yet, and a cancelled one isn't owed. */
export const isOwed = (status: string) => status !== "nuevo" && status !== "cancelado";

export function balanceOf(orders: { status: string; total: number }[], payments: { amount: number }[]) {
  return orders.reduce((n, o) => n + (isOwed(o.status) ? o.total : 0), 0) - payments.reduce((n, p) => n + p.amount, 0);
}

type LedgerOrder = { id: string; number: number; status: string; created_at: string; total: number };
type LedgerPayment = { id: string; created_at: string; amount: number; method: string; order_id: string | null; note: string | null };
export type LedgerEntry<P extends LedgerPayment = LedgerPayment> =
  | { kind: "pedido"; at: string; amount: number; balance: number; order: LedgerOrder }
  | { kind: "pago"; at: string; amount: number; balance: number; payment: P };

/** Orders that count and payments, newest first, each with the balance right after it. */
export function ledger<P extends LedgerPayment>(orders: LedgerOrder[], payments: P[]): LedgerEntry<P>[] {
  const entries: LedgerEntry<P>[] = [
    ...orders.filter((o) => isOwed(o.status)).map((o) => ({ kind: "pedido" as const, at: o.created_at, amount: o.total, balance: 0, order: o })),
    ...payments.map((p) => ({ kind: "pago" as const, at: p.created_at, amount: -p.amount, balance: 0, payment: p })),
  ].sort((a, b) => a.at.localeCompare(b.at) || (a.kind === b.kind ? 0 : a.kind === "pedido" ? -1 : 1));
  let running = 0;
  for (const e of entries) e.balance = running += e.amount;
  return entries.reverse();
}
