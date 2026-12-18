"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { STOCK_REASONS, needsNote, stockDelta, type StockMode } from "@/lib/stock";
import { inputClass } from "@/components/admin/ui";
import { adjustStockAction, type StockState } from "./actions";

const MODES: { value: StockMode; label: string; hint: string }[] = [
  { value: "in", label: "Ingreso", hint: "Suma prendas" },
  { value: "out", label: "Salida", hint: "Resta prendas" },
  { value: "count", label: "Conteo", hint: "Fija el total" },
];

const square = "inline-flex size-11 items-center justify-center rounded-md border border-borde bg-white text-tinta transition-colors hover:border-tinta-2 disabled:opacity-40";

export type ShelfBranch = { id: string; name: string; stock: number };

/** Movement form for one variant in one branch: type, quantity, preset reason, live preview of the resulting stock. */
export function StockAdjust({ variantId, branches, initialBranch, low }: { variantId: string; branches: ShelfBranch[]; initialBranch: string; low: number }) {
  const [branchId, setBranchId] = useState(initialBranch);
  const stock = branches.find((b) => b.id === branchId)?.stock ?? 0;
  const [mode, setMode] = useState<StockMode>("in");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState(STOCK_REASONS.in[0]);
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState(async (prev: StockState, form: FormData) => {
    const result = await adjustStockAction(prev, form);
    if (result?.message) {
      if (mode !== "count") setQty(1);
      setNote("");
    }
    return result;
  }, undefined);
  const box = useRef<HTMLDivElement>(null);

  // Phones: the panel sits above the grid, so bring it into view when a cell is picked.
  useEffect(() => {
    if (matchMedia("(max-width: 1023px)").matches) box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [variantId]);

  const pick = (m: StockMode) => {
    setMode(m);
    setReason(STOCK_REASONS[m][0]);
    setQty(m === "count" ? stock : 1);
  };
  const after = stock + stockDelta(mode, qty, stock);
  const invalid = after < 0 || (mode !== "count" && qty < 1) || (needsNote(reason) && !note.trim());

  return (
    <div ref={box} className="scroll-mt-4 space-y-5">
      {branches.length > 1 && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Sucursal</span>
          <select
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              if (mode === "count") setQty(branches.find((b) => b.id === e.target.value)?.stock ?? 0);
            }}
            className={inputClass}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · hay {b.stock}
              </option>
            ))}
          </select>
        </label>
      )}
      <div role="radiogroup" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-1 rounded-md bg-niebla p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={mode === m.value}
            onClick={() => pick(m.value)}
            className={`rounded-[5px] px-2 py-2 text-center transition-colors ${mode === m.value ? "bg-white text-tinta" : "text-tinta-2 hover:text-tinta"}`}
          >
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="block text-[11px]">{m.hint}</span>
          </button>
        ))}
      </div>

      <form action={action} className="space-y-5">
        <input type="hidden" name="variantId" value={variantId} />
        <input type="hidden" name="branchId" value={branchId} />
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="reason" value={reason} />

        <div>
          <label htmlFor="qty" className="mb-1.5 block text-sm font-medium">
            {mode === "count" ? "¿Cuántas contaste?" : "Cantidad"}
          </label>
          <div className="flex items-center gap-2">
            <button type="button" className={square} aria-label="Una menos" disabled={qty <= (mode === "count" ? 0 : 1)} onClick={() => setQty((n) => n - 1)}>
              <Minus size={18} aria-hidden />
            </button>
            <input
              id="qty"
              name="qty"
              type="number"
              inputMode="numeric"
              min={mode === "count" ? 0 : 1}
              max={100000}
              value={qty}
              onChange={(e) => setQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              onFocus={(e) => e.target.select()}
              className={`${inputClass} h-11 !w-24 text-center text-lg font-semibold tabular-nums`}
            />
            <button type="button" className={square} aria-label="Una más" onClick={() => setQty((n) => n + 1)}>
              <Plus size={18} aria-hidden />
            </button>
          </div>
        </div>

        <p className="flex items-baseline justify-between rounded-md border border-linea px-4 py-3" aria-live="polite">
          <span className="text-sm text-tinta-2">Queda</span>
          <span className="tabular-nums">
            <span className="text-tinta-2">{stock}</span>
            <span className="mx-2 text-tinta-2" aria-hidden>
              →
            </span>
            <span className="sr-only">pasa a</span>
            <strong className={`text-2xl ${after < 0 || after === 0 ? "text-error" : after <= low ? "text-flor-texto" : "text-tinta"}`}>{after}</strong>
          </span>
        </p>
        {after < 0 && <p className="-mt-3 text-sm text-error">No alcanza: hay {stock}.</p>}

        {STOCK_REASONS[mode].length > 1 && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Motivo</legend>
            <div className="grid grid-cols-2 gap-2">
              {STOCK_REASONS[mode].map((r) => (
                <label
                  key={r}
                  className={`cursor-pointer rounded-md border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hoja ${r === reason ? "border-noche bg-noche font-medium text-white" : "border-borde bg-white hover:border-tinta-2"}`}
                >
                  <input type="radio" name="reason-pick" value={r} checked={r === reason} onChange={() => setReason(r)} className="sr-only" />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            Nota {needsNote(reason) ? <span className="text-error">(obligatoria)</span> : <span className="font-normal text-tinta-2">(opcional)</span>}
          </span>
          <input name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ej.: remito 0042, proveedor Juana" className={inputClass} />
        </label>

        <button disabled={pending || invalid} className="flex h-11 w-full items-center justify-center rounded-md bg-noche text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-tinta-2">
          {pending ? "Guardando…" : mode === "in" ? `Sumar ${qty}` : mode === "out" ? `Restar ${qty}` : `Fijar en ${qty}`}
        </button>
        {state?.error && (
          <p role="alert" className="rounded-md bg-error-suave px-3 py-2 text-sm text-error">
            {state.error}
          </p>
        )}
        {state?.message && (
          <p role="status" className="rounded-md bg-ok-suave px-3 py-2 text-sm text-ok">
            {state.message}
          </p>
        )}
      </form>
    </div>
  );
}
