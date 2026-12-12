export type StockMode = "in" | "out" | "count";

/** Preset reasons per movement type; the ones starting with "Otr" need a written note. */
export const STOCK_REASONS: Record<StockMode, string[]> = {
  in: ["Llegó mercadería", "Devolución de cliente", "Otro ingreso"],
  out: ["Falla o rotura", "Muestra o regalo", "Pérdida", "Otra salida"],
  count: ["Conteo de inventario"],
};

export const needsNote = (reason: string) => reason.startsWith("Otr");

/** Units to add (negative to remove) so the variant ends where the movement says. */
export function stockDelta(mode: StockMode, qty: number, current: number) {
  return mode === "in" ? qty : mode === "out" ? -qty : qty - current;
}
