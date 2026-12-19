"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { panelBox } from "@/components/admin/ui";
import { Select } from "@/components/admin/Select";
import { setPosBranchAction } from "./actions";

type B = { id: string; name: string };

/** With `current`: the branch this device sells from, switchable. Without: the one-time choice before selling. */
export function BranchPicker({ branches, current }: { branches: B[]; current?: B }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const choose = (id: string) =>
    start(async () => {
      const r = await setPosBranchAction(id);
      if (r.error) return setError(r.error);
      router.refresh();
    });

  if (current)
    return (
      <label className="flex items-center gap-2 text-sm text-tinta-2">
        <MapPin size={15} aria-hidden />
        <span className="sr-only">Sucursal de este mostrador</span>
        {branches.length > 1 ? (
          <Select
            value={current.id}
            disabled={pending}
            onChange={choose}
            className="rounded-md border border-linea bg-white py-1.5 pl-2 pr-2 font-medium text-tinta hover:border-tinta-2"
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
          />
        ) : (
          <span className="font-medium text-tinta">{current.name}</span>
        )}
        {error && <span role="alert" className="text-error">{error}</span>}
      </label>
    );

  return (
    <section className={`${panelBox} max-w-lg space-y-4`} aria-labelledby="elegir-sucursal">
      <div>
        <h2 id="elegir-sucursal" className="text-lg font-semibold">¿En qué sucursal está este mostrador?</h2>
        <p className="mt-1 text-sm text-tinta-2">Se elige una vez en esta tablet o computadora. Las ventas se descuentan del stock de esa sucursal.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {branches.map((b) => (
          <button
            key={b.id}
            type="button"
            disabled={pending}
            onClick={() => choose(b.id)}
            className="flex h-14 items-center gap-2 rounded-md border border-linea px-4 text-left font-semibold hover:border-noche hover:bg-niebla disabled:opacity-60"
          >
            <MapPin size={16} aria-hidden className="text-hoja" /> {b.name}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </section>
  );
}
