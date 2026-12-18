"use client";

import { useActionState, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { METHOD_LABEL, PAYMENT_METHODS } from "@/lib/ledger";
import { Feedback, inputClass, secondaryButton } from "@/components/admin/ui";
import { deletePaymentAction, registerPaymentAction, type PaymentState } from "./actions";

/** Amount, method and note; `suggested` prefills what is still owed. */
export function PaymentForm({ orderId, customerId, suggested, label = "Registrar pago" }: { orderId?: string; customerId?: string; suggested?: number; label?: string }) {
  const [state, action, pending] = useActionState(registerPaymentAction, undefined);
  return (
    <form action={action} className="space-y-2">
      {orderId && <input type="hidden" name="orderId" value={orderId} />}
      {customerId && <input type="hidden" name="customerId" value={customerId} />}
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Monto ($)</span>
          <input name="amount" type="number" inputMode="numeric" required min={1} step={1} defaultValue={suggested && suggested > 0 ? suggested : ""} className={`${inputClass} w-36`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Medio</span>
          <select name="method" defaultValue="efectivo" className={inputClass}>
            {PAYMENT_METHODS.map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
        </label>
        <label className="block min-w-40 flex-1">
          <span className="mb-1 block text-sm font-medium">
            Nota <span className="font-normal text-tinta-2">(opcional)</span>
          </span>
          <input name="note" maxLength={200} className={inputClass} />
        </label>
        <button disabled={pending} className={secondaryButton}>
          {pending ? "Guardando…" : label}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export type PaymentRow = { id: string; created_at: string; amount: number; method: string; note: string | null; by: string | null };

/** Trash icon, then an inline "¿Borrar? Sí / No" so one stray click can't remove a payment. */
export function DeletePayment({ id, amount, at }: { id: string; amount: number; at: string }) {
  const [state, setState] = useState<PaymentState>();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  return (
    <span className="flex items-center gap-2 text-xs">
      {confirming ? (
        <>
          ¿Borrar?
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => setState(await deletePaymentAction(id)))}
            className="font-semibold text-error underline"
          >
            Sí
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="text-tinta-2 underline">
            No
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Borrar pago de ${formatARS(amount)} del ${formatDateTimeAR(at)}`}
          title="Borrar (cargado por error)"
          className="rounded-md p-1.5 text-tinta-2 hover:bg-niebla hover:text-error"
        >
          <Trash2 size={15} aria-hidden />
        </button>
      )}
      {state?.error && <span role="alert" className="text-error">{state.error}</span>}
    </span>
  );
}

export function PaymentList({ payments, canDelete }: { payments: PaymentRow[]; canDelete: boolean }) {
  if (!payments.length) return <p className="text-sm text-tinta-2">Todavía no hay pagos.</p>;
  return (
    <ul className="divide-y divide-linea text-sm">
      {payments.map((p) => (
        <li key={p.id} className="flex items-baseline gap-3 py-2">
          <span className="min-w-0 flex-1">
            <span className="block">
              {METHOD_LABEL[p.method] ?? p.method}
              {p.note && <span className="text-tinta-2"> · {p.note}</span>}
            </span>
            <span className="block text-xs text-tinta-2">
              {formatDateTimeAR(p.created_at)}
              {p.by && ` · ${p.by}`}
            </span>
          </span>
          <span className="font-semibold tabular-nums text-ok">{formatARS(p.amount)}</span>
          {canDelete && <DeletePayment id={p.id} amount={p.amount} at={p.created_at} />}
        </li>
      ))}
    </ul>
  );
}
