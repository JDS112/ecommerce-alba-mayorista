// Payment methods (supabase/migrations/0014_payments.sql). Nobody owes: every order is charged in full (0018_no_debt.sql).

export const PAYMENT_METHODS = [
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number][0];
// tarjeta and otro only appear on sales and payments recorded before 0014.
export const METHOD_LABEL: Record<string, string> = { ...Object.fromEntries(PAYMENT_METHODS), tarjeta: "Tarjeta", otro: "Otro" };

