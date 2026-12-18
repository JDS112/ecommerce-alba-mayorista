"use client";

import { useActionState, useState, useTransition } from "react";
import { Feedback, inputClass, panelBox, secondaryButton } from "@/components/admin/ui";
import { createBranchAction, renameBranchAction, setBranchActiveAction, type BranchState } from "./branch-actions";

type Row = { id: string; name: string; active: boolean; units: number };

function BranchRow({ b, onResult }: { b: Row; onResult: (s: BranchState) => void }) {
  const [name, setName] = useState(b.name);
  const [pending, start] = useTransition();
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={`Nombre de la sucursal ${b.name}`}
        maxLength={40}
        className={`${inputClass} w-auto min-w-0 flex-1 ${b.active ? "" : "text-tinta-2"}`}
      />
      {name.trim() !== b.name && (
        <button type="button" disabled={pending} onClick={() => start(async () => onResult(await renameBranchAction(b.id, name)))} className={secondaryButton}>
          Guardar
        </button>
      )}
      <span className="w-24 text-right text-sm tabular-nums text-tinta-2">
        {b.units} {b.units === 1 ? "prenda" : "prendas"}
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => onResult(await setBranchActiveAction(b.id, !b.active)))}
        className="w-20 text-right text-sm font-medium text-tinta-2 underline hover:text-tinta"
      >
        {b.active ? "Cerrar" : "Reabrir"}
      </button>
    </li>
  );
}

/** List of branches with rename / close, plus "add one". */
export function Branches({ branches }: { branches: Row[] }) {
  const [state, action, pending] = useActionState(createBranchAction, undefined);
  const [rowState, setRowState] = useState<BranchState>();
  return (
    <section className={`${panelBox} space-y-4`} aria-labelledby="sucursales">
      <div>
        <h2 id="sucursales" className="font-semibold">Sucursales</h2>
        <p className="mt-1 text-sm text-tinta-2">Cada una tiene su propio stock. La tienda web vende la suma de todas.</p>
      </div>
      <ul className="divide-y divide-linea">
        {branches.map((b) => (
          <BranchRow key={b.id + b.name + b.active} b={b} onResult={setRowState} />
        ))}
      </ul>
      <Feedback state={rowState} />
      <form action={action} className="flex gap-2 border-t border-linea pt-4">
        <input name="name" required minLength={2} maxLength={40} placeholder="Nueva sucursal, ej. Centro" aria-label="Nombre de la nueva sucursal" className={inputClass} />
        <button disabled={pending} className={secondaryButton}>
          Agregar
        </button>
      </form>
      <Feedback state={state} />
    </section>
  );
}
