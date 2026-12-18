"use client";

import { useState, useTransition } from "react";
import { mergeCustomersAction, type CustomerState } from "../actions";
import { secondaryButton } from "@/components/admin/ui";

/** "Unir" then an inline "¿Seguro? Sí / No": merging can't be undone. */
export function MergeCustomer({ fromId, intoId, fromName }: { fromId: string; intoId: string; fromName: string }) {
  const [state, setState] = useState<CustomerState>();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (state?.message) return <p role="status" className="text-sm text-ok">{state.message}</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {confirming ? (
        <>
          <span>Los pedidos y pagos de {fromName} pasan a este cliente y ese registro se borra. No se puede deshacer.</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => setState(await mergeCustomersAction(fromId, intoId)))}
            className="font-semibold text-error underline"
          >
            {pending ? "Uniendo…" : "Sí, unir"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="text-tinta-2 underline">
            No
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={secondaryButton}>
          Unir con este cliente
        </button>
      )}
      {state?.error && <span role="alert" className="text-error">{state.error}</span>}
    </div>
  );
}
