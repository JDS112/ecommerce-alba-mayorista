"use client";

import { useActionState, useState } from "react";
import { ArrowRight } from "lucide-react";
import { inputClass } from "@/components/admin/ui";
import { transferStockAction } from "./actions";
import type { ShelfBranch } from "./StockAdjust";

/** Move units of one variant between branches. What the web can sell doesn't change. */
export function StockTransfer({ variantId, branches }: { variantId: string; branches: ShelfBranch[] }) {
  const withStock = branches.filter((b) => b.stock > 0);
  const [from, setFrom] = useState(withStock[0]?.id ?? branches[0].id);
  const [picked, setTo] = useState("");
  const to = picked && picked !== from ? picked : (branches.find((b) => b.id !== from)?.id ?? "");
  const [state, action, pending] = useActionState(transferStockAction, undefined);
  const max = branches.find((b) => b.id === from)?.stock ?? 0;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="variantId" value={variantId} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <label className="block min-w-0">
          <span className="mb-1.5 block text-sm font-medium">Desde</span>
          <select name="from" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.stock}
              </option>
            ))}
          </select>
        </label>
        <ArrowRight size={18} aria-hidden className="mb-3 text-tinta-2" />
        <label className="block min-w-0">
          <span className="mb-1.5 block text-sm font-medium">Hacia</span>
          <select name="to" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass}>
            {branches
              .filter((b) => b.id !== from)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {b.stock}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="flex items-end gap-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Cantidad</span>
          <input name="qty" type="number" inputMode="numeric" required min={1} max={max || 1} defaultValue={1} className={`${inputClass} h-11 !w-24 text-center font-semibold tabular-nums`} />
        </label>
        <button disabled={pending || max === 0 || !to || to === from} className="flex h-11 flex-1 items-center justify-center rounded-md border border-noche text-sm font-semibold text-tinta transition-colors hover:bg-niebla disabled:border-linea disabled:text-tinta-2">
          {pending ? "Pasando…" : "Pasar"}
        </button>
      </div>
      {max === 0 && <p className="text-sm text-tinta-2">En esa sucursal no hay de este talle.</p>}
      {state?.error && <p role="alert" className="rounded-md bg-error-suave px-3 py-2 text-sm text-error">{state.error}</p>}
      {state?.message && <p role="status" className="rounded-md bg-ok-suave px-3 py-2 text-sm text-ok">{state.message}</p>}
    </form>
  );
}
