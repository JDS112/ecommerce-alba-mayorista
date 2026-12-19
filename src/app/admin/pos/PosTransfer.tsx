"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { inputClass } from "@/components/admin/ui";
import { Select } from "@/components/admin/Select";
import { posTransferAction } from "./actions";
import type { PosVariant } from "./Pos";

/** Bring a size that is out here from another branch, right from the counter. */
export function PosTransfer({ variant, branchName, onClose }: { variant: PosVariant | null; branchName: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Mounted with key={variantId}, so every opening starts fresh. Default: the branch with the most units.
  const [from, setFrom] = useState(() => [...(variant?.elsewhere ?? [])].sort((a, b) => b.stock - a.stock)[0]?.branchId ?? "");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();

  useEffect(() => {
    if (variant && !dialog.current?.open) dialog.current?.showModal();
  }, [variant]);

  const max = variant?.elsewhere.find((o) => o.branchId === from)?.stock ?? 0;
  const n = Number(qty);
  const valid = Number.isInteger(n) && n >= 1 && n <= max;

  function move() {
    if (!variant) return;
    setError(undefined);
    startTransition(async () => {
      const res = await posTransferAction({ variantId: variant.variantId, from, qty: n });
      if (!res.ok) return setError(res.error);
      setDone(res.message);
      router.refresh(); // the size now shows this branch's stock and can go on the ticket
    });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="pt-title"
      onClose={onClose}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-tinta backdrop:bg-noche/50"
    >
      {variant && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && !pending) move();
          }}
          className="space-y-4 p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="pt-title" className="text-lg font-semibold">
                Traer a {branchName}
              </h2>
              <p className="mt-0.5 text-sm text-tinta-2">
                {variant.productName} · {variant.color} · {variant.size}
              </p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar" className="-mr-2 -mt-1 rounded-md p-2 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={18} aria-hidden />
            </button>
          </div>

          {done ? (
            <>
              <p role="status" className="rounded-md bg-ok-suave px-3 py-2.5 text-sm font-medium text-ok">
                {done} Ya lo podés sumar al ticket.
              </p>
              <button type="button" autoFocus onClick={() => dialog.current?.close()} className="flex h-12 w-full items-center justify-center rounded-md bg-noche font-semibold text-white hover:bg-noche-2">
                Listo
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_auto_auto] items-end gap-2">
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-sm font-medium">Desde</span>
                  <Select name="from" value={from} onChange={setFrom} options={variant.elsewhere.map((o) => ({ value: o.branchId, label: `${o.branch} · hay ${o.stock}` }))} />
                </label>
                <ArrowRight size={18} aria-hidden className="mb-3 text-tinta-2" />
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Cantidad</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={max}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className={`${inputClass} h-11 !w-20 text-center font-semibold tabular-nums`}
                  />
                </label>
              </div>
              <p className="text-sm text-tinta-2">El stock pasa a {branchName} ahora. Acordate de pedir la prenda a la otra sucursal.</p>
              {!valid && qty !== "" && <p className="text-sm text-error">Elegí entre 1 y {max}.</p>}
              {error && (
                <p role="alert" className="rounded-md bg-error-suave px-3 py-2 text-sm text-error">
                  {error}
                </p>
              )}
              <button
                disabled={!valid || pending}
                className="flex h-12 w-full items-center justify-center rounded-md bg-noche font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado"
              >
                {pending ? "Pasando…" : `Traer ${valid ? `${n} ` : ""}a ${branchName}`}
              </button>
            </>
          )}
        </form>
      )}
    </dialog>
  );
}
