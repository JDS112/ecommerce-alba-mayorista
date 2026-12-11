"use client";

import { useActionState } from "react";
import { adjustStockAction } from "./actions";

const small = "rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm";

export function StockAdjust({ variantId, label }: { variantId: string; label: string }) {
  const [state, action, pending] = useActionState(adjustStockAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="variantId" value={variantId} />
      <input name="qty" type="number" min={1} required placeholder="Cant." aria-label={`Cantidad para ${label}`} className={`${small} w-20`} />
      <input name="note" required maxLength={200} placeholder="Motivo" aria-label={`Motivo para ${label}`} className={`${small} w-36`} />
      <button name="dir" value="in" disabled={pending} className={`${small} font-medium text-emerald-700`}>
        + Ingreso
      </button>
      <button name="dir" value="out" disabled={pending} className={`${small} font-medium text-red-700`}>
        − Ajuste
      </button>
      {state?.error && <span role="alert" className="text-xs text-red-700">{state.error}</span>}
      {state?.message && <span role="status" className="text-xs text-emerald-700">{state.message}</span>}
    </form>
  );
}
