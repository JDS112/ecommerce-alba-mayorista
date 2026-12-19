"use client";

import { useState, useTransition } from "react";
import { Feedback, primaryButton } from "@/components/admin/ui";
import { Select } from "@/components/admin/Select";
import { assignOrderBranchesAction, type OrderState } from "../actions";

export type PendingLine = { id: string; label: string; quantity: number; shelves: { id: string; name: string; stock: number }[] };

/** One select per web line still waiting for a branch; defaults to the branch that has the most of it. */
export function AssignBranches({ orderId, lines }: { orderId: string; lines: PendingLine[] }) {
  const [pick, setPick] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((l) => [l.id, [...l.shelves].sort((a, b) => b.stock - a.stock).find((s) => s.stock >= l.quantity)?.id ?? ""])),
  );
  const [state, setState] = useState<OrderState>();
  const [pending, start] = useTransition();
  const ready = lines.every((l) => pick[l.id]);

  return (
    <div className="space-y-3 rounded-md border border-flor bg-flor-suave/40 p-4">
      <div>
        <h3 className="text-sm font-semibold">¿De qué sucursal sale cada prenda?</h3>
        <p className="text-xs text-tinta-2">Las prendas están reservadas. Al asignarlas se descuentan del stock de esa sucursal.</p>
      </div>
      <ul className="space-y-2">
        {lines.map((l) => (
          <li key={l.id} className="grid gap-1.5 sm:grid-cols-[1fr_14rem] sm:items-center">
            <span className="text-sm">
              {l.quantity} × {l.label}
            </span>
            <Select
              aria-label={`Sucursal para ${l.label}`}
              value={pick[l.id]}
              onChange={(v) => setPick((p) => ({ ...p, [l.id]: v }))}
              placeholder={l.shelves.some((s) => s.stock >= l.quantity) ? "Elegí sucursal" : "Ninguna tiene suficiente"}
              options={l.shelves.map((s) => ({ value: s.id, label: `${s.name} · hay ${s.stock}`, disabled: s.stock < l.quantity }))}
            />
          </li>
        ))}
      </ul>
      {!ready && lines.some((l) => !l.shelves.some((s) => s.stock >= l.quantity)) && (
        <p className="text-xs text-tinta-2">Si ninguna sucursal tiene la cantidad completa, pasá prendas de una a otra desde Stock.</p>
      )}
      <button
        type="button"
        disabled={!ready || pending}
        onClick={() => start(async () => setState(await assignOrderBranchesAction({ orderId, assign: lines.map((l) => ({ item_id: l.id, branch_id: pick[l.id] })) })))}
        className={primaryButton}
      >
        {pending ? "Asignando…" : "Asignar sucursales"}
      </button>
      <Feedback state={state} />
    </div>
  );
}
