"use client";

import { useActionState } from "react";
import { adjustStockAction } from "./actions";

const small = "rounded-md border border-linea bg-white px-2 py-1 text-sm";

export function StockAdjust({ variantId, label }: { variantId: string; label: string }) {
  const [state, action, pending] = useActionState(adjustStockAction, undefined);
  return (
    <form action={action} className="flex items-center gap-1.5 whitespace-nowrap">
      <input type="hidden" name="variantId" value={variantId} />
      <input name="qty" type="number" min={1} required placeholder="Cant." aria-label={`Cantidad para ${label}`} className={`${small} w-20`} />
      <input name="note" required maxLength={200} placeholder="Motivo" aria-label={`Motivo para ${label}`} className={`${small} w-36`} />
      <button name="dir" value="in" disabled={pending} className={`${small} font-medium text-ok`}>
        + Ingreso
      </button>
      <button name="dir" value="out" disabled={pending} className={`${small} font-medium text-error`}>
        − Ajuste
      </button>
      {state?.error && <span role="alert" className="text-xs text-error">{state.error}</span>}
      {state?.message && <span role="status" className="text-xs text-ok">{state.message}</span>}
    </form>
  );
}
