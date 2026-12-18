"use client";

import { useActionState, useState } from "react";
import { PackageX } from "lucide-react";
import { STOCK_REASONS, needsNote } from "@/lib/stock";
import { inputClass } from "@/components/admin/ui";
import { zeroProductStockAction, type StockState } from "./actions";

/** "Vaciar stock" for one product in one branch: an inline confirm with a shared reason, so the whole model goes to 0 there in one step. */
export function ZeroProduct({ productId, branchId, branchName, name, sizes, units }: { productId: string; branchId: string; branchName: string; name: string; sizes: number; units: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("Pérdida");
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState(async (prev: StockState, form: FormData) => {
    const result = await zeroProductStockAction(prev, form);
    // Close on success; on error the form stays open with the message.
    if (result?.message) {
      setOpen(false);
      setNote("");
    }
    return result;
  }, undefined);

  if (!open)
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={units === 0}
          className="inline-flex items-center gap-1 text-sm text-tinta-2 transition-colors hover:text-error disabled:pointer-events-none disabled:opacity-40"
        >
          <PackageX size={14} aria-hidden /> Vaciar en {branchName}
        </button>
        {state?.message && (
          <p role="status" className="basis-full rounded-md bg-ok-suave px-3 py-2 text-sm text-ok">
            {state.message}
          </p>
        )}
        {state?.error && (
          <p role="alert" className="basis-full rounded-md bg-error-suave px-3 py-2 text-sm text-error">
            {state.error}
          </p>
        )}
      </>
    );

  return (
    <form
      action={action}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="mt-2 basis-full space-y-3 rounded-md border border-error/30 bg-error-suave/40 p-4"
    >
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="branchId" value={branchId} />
      <input type="hidden" name="reason" value={reason} />
      <p className="text-sm">
        Vas a dejar en <strong>0</strong> los <strong>{sizes} talles</strong> con stock de {name} en <strong>{branchName}</strong> ({units} prendas). Cada talle queda registrado en su historial.
      </p>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Motivo</legend>
        <div className="flex flex-wrap gap-2">
          {[...STOCK_REASONS.out, "Conteo de inventario"].map((r) => (
            <label
              key={r}
              className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hoja ${r === reason ? "border-noche bg-noche font-medium text-white" : "border-borde bg-white hover:border-tinta-2"}`}
            >
              <input type="radio" name="reason-pick" value={r} checked={r === reason} onChange={() => setReason(r)} className="sr-only" />
              {r}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">
          Nota {needsNote(reason) ? <span className="text-error">(obligatoria)</span> : <span className="font-normal text-tinta-2">(opcional)</span>}
        </span>
        <input name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ej.: se mojó la caja en el depósito" className={inputClass} />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-md bg-error-suave px-3 py-2 text-sm text-error">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          disabled={pending || (needsNote(reason) && !note.trim())}
          className="inline-flex h-10 items-center rounded-md bg-error px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {pending ? "Vaciando…" : `Dejar ${sizes} talles en 0`}
        </button>
        {/* Focus lands on Cancelar: the safe choice for a destructive confirm, and it makes Escape work right away. */}
        <button type="button" autoFocus onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-md border border-borde bg-white px-4 text-sm font-medium hover:border-tinta-2">
          Cancelar
        </button>
      </div>
    </form>
  );
}
