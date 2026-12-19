"use client";

import { useActionState } from "react";
import { updateCustomerAction } from "../actions";
import { Feedback, inputClass, secondaryButton } from "@/components/admin/ui";
import { Select } from "@/components/admin/Select";

export function CustomerForm({ id, type, notes }: { id: string; type: string; notes: string }) {
  const [state, action, pending] = useActionState(updateCustomerAction, undefined);
  return (
    <form action={action} className="space-y-3 border-t border-linea pt-3">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Tipo (informativo, no cambia precios)</span>
        <Select
          name="type"
          defaultValue={type}
          className={`${inputClass} max-w-xs`}
          options={[
            { value: "minorista", label: "Minorista" },
            { value: "mayorista", label: "Mayorista" },
          ]}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Notas</span>
        <textarea name="notes" rows={3} maxLength={1000} defaultValue={notes} className={inputClass} />
      </label>
      <button disabled={pending} className={secondaryButton}>
        Guardar
      </button>
      <Feedback state={state} />
    </form>
  );
}
