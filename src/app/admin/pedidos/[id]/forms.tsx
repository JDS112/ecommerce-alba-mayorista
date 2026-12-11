"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { cancelOrderAction, setOrderStatusAction, setShippingCostAction, type OrderState } from "../actions";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { Feedback, inputClass, secondaryButton } from "@/components/admin/ui";

export function StatusForm({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [state, action, pending] = useActionState(setOrderStatusAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Estado</span>
        <select name="status" defaultValue={status} className={inputClass}>
          {Object.entries(STATUS_LABEL)
            .filter(([k]) => k !== "cancelado")
            .map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
        </select>
      </label>
      <button disabled={pending} className={secondaryButton}>
        Cambiar
      </button>
      <div className="w-full">
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function ShippingForm({ orderId, shippingCost }: { orderId: string; shippingCost: number }) {
  const [state, action, pending] = useActionState(setShippingCostAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Costo de envío ($)</span>
        <input name="shippingCost" type="number" min={0} step={1} defaultValue={shippingCost} className={`${inputClass} w-40`} />
      </label>
      <button disabled={pending} className={secondaryButton}>
        Guardar envío
      </button>
      <div className="w-full">
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function CancelOrderButton({ orderId, number }: { orderId: string; number: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<OrderState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="border-t border-neutral-100 pt-3">
      <button type="button" onClick={() => dialog.current?.showModal()} className="text-sm font-medium text-red-700 underline">
        Cancelar pedido
      </button>
      <Feedback state={state} />
      <dialog ref={dialog} className="m-auto max-w-sm rounded-xl p-6 backdrop:bg-black/40">
        <p className="font-medium">¿Cancelar el pedido #{number}?</p>
        <p className="mt-1 text-sm text-neutral-600">Las prendas vuelven al stock. No se puede deshacer.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className={secondaryButton}>
            Volver
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setState(await cancelOrderAction(orderId));
                dialog.current?.close();
              })
            }
            className="rounded-full bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Sí, cancelar
          </button>
        </div>
      </dialog>
    </div>
  );
}
