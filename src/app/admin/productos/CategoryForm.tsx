"use client";

import { useActionState } from "react";
import { saveCategoryAction } from "./actions";
import { Feedback, inputClass, secondaryButton } from "@/components/admin/ui";

export function CategoryForm() {
  const [state, action, pending] = useActionState(saveCategoryAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input name="name" placeholder="Nueva categoría" aria-label="Nueva categoría" required className={inputClass} />
        <input name="sort" type="number" placeholder="Orden" aria-label="Orden" className={`${inputClass} w-24`} />
        <button disabled={pending} className={secondaryButton}>
          Agregar
        </button>
      </div>
      <Feedback state={state} />
    </form>
  );
}
