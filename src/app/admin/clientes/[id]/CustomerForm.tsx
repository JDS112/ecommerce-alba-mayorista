"use client";

import { useActionState } from "react";
import { updateCustomerAction } from "../actions";
import { Feedback, inputClass, secondaryButton } from "@/components/admin/ui";

export function CustomerForm({ id, type, notes }: { id: string; type: string; notes: string }) {
  const [state, action, pending] = useActionState(updateCustomerAction, undefined);
  return (
    <form action={action} className="space-y-3 border-t border-neutral-100 pt-3">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Tipo (informativo, no cambia precios)</span>
        <select name="type" defaultValue={type} className={`${inputClass} max-w-xs`}>
          <option value="minorista">Minorista</option>
          <option value="mayorista">Mayorista</option>
        </select>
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
