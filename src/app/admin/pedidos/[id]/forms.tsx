"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { cancelOrderAction, setOrderStatusAction, setShippingCostAction, type OrderState } from "../actions";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { Feedback, inputClass, primaryButton, secondaryButton, STATUS_ICON } from "@/components/admin/ui";

const STEPS = ["nuevo", "confirmado", "pagado", "enviado", "entregado"] as const;
// Reached only with the whole total charged (0018_no_debt.sql); "pagado" itself is set by charging.
const NEEDS_PAYMENT = new Set<string>(["pagado", "enviado", "entregado"]);

/** The order's path as steps: the next one is a single button, any other step is one click away (to fix a mistake). */
export function StatusForm({ orderId, status, paid }: { orderId: string; status: OrderStatus; paid: boolean }) {
  const [state, action, pending] = useActionState(setOrderStatusAction, undefined);
  const at = STEPS.indexOf(status as (typeof STEPS)[number]);
  const next = STEPS[at + 1];
  const blocked = (s: string) => !paid && NEEDS_PAYMENT.has(s);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <ol aria-label="Estado del pedido">
        {STEPS.map((s, i) => {
          const done = i < at;
          const here = i === at;
          const Icon = STATUS_ICON[s];
          return (
            <li key={s} className="relative">
              {i < STEPS.length - 1 && <span aria-hidden className={`absolute left-[21.5px] top-[34px] h-3 w-px ${done ? "bg-hoja" : "bg-linea"}`} />}
              <button
                name="status"
                value={s}
                disabled={pending || here || blocked(s)}
                aria-current={here ? "step" : undefined}
                title={here ? undefined : blocked(s) ? "Primero cobrá el total" : `Pasar a ${STATUS_LABEL[s].toLowerCase()}`}
                className="relative flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors enabled:hover:bg-niebla disabled:cursor-default"
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full border ${
                    here ? "border-noche bg-noche text-white" : done ? "border-hoja bg-hoja text-white" : "border-borde bg-white text-apagado"
                  }`}
                >
                  <Icon size={15} strokeWidth={2} aria-hidden />
                </span>
                <span className={here ? "font-semibold text-tinta" : done ? "text-tinta" : "text-tinta-2"}>{STATUS_LABEL[s]}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {next && !blocked(next) && (
        <button name="status" value={next} disabled={pending} className={`${primaryButton} w-full`}>
          {pending ? "Guardando…" : `Marcar como ${STATUS_LABEL[next].toLowerCase()}`}
        </button>
      )}
      {next && blocked(next) && <p className="text-sm text-tinta-2">Para seguir, cobrá el total en Pagos.</p>}
      <Feedback state={state} />
    </form>
  );
}

export function ShippingForm({ orderId, shippingCost }: { orderId: string; shippingCost: number }) {
  const [state, action, pending] = useActionState(setShippingCostAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="orderId" value={orderId} />
      <label htmlFor="shippingCost" className="block text-sm font-medium">
        Costo de envío
      </label>
      <div className="flex gap-2">
        <span className="relative min-w-0 flex-1">
          <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2">$</span>
          <input id="shippingCost" name="shippingCost" type="number" inputMode="numeric" min={0} step={1} defaultValue={shippingCost} className={`${inputClass} pl-7 tabular-nums`} />
        </span>
        <button disabled={pending} className={secondaryButton}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export function CancelOrderButton({ orderId, number }: { orderId: string; number: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<OrderState>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-2 px-1">
      <button type="button" onClick={() => dialog.current?.showModal()} className="text-sm font-medium text-error underline underline-offset-2">
        Cancelar pedido
      </button>
      <Feedback state={state} />
      <dialog ref={dialog} className="m-auto max-w-sm rounded-xl p-6 backdrop:bg-black/40">
        <p className="font-medium">¿Cancelar el pedido #{number}?</p>
        <p className="mt-1 text-sm text-tinta-2">
          Las prendas vuelven al stock y, si se cobró, se anula el cobro. No se puede deshacer.
        </p>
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
            className="rounded-full bg-error px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Sí, cancelar
          </button>
        </div>
      </dialog>
    </div>
  );
}
