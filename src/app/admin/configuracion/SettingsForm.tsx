"use client";

import { useActionState } from "react";
import type { Settings } from "@/lib/settings";
import { updateSettingsAction } from "./actions";
import { Feedback, Field, primaryButton } from "@/components/admin/ui";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState(updateSettingsAction, undefined);
  return (
    <form action={action} className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5">
      <Field label="Nombre de la tienda" name="storeName" required maxLength={60} defaultValue={settings.store_name} />
      <Field label="Mínimo de prendas para precio mayorista" name="wholesaleMinQty" type="number" min={1} required defaultValue={settings.wholesale_min_qty} />
      <Field
        label="WhatsApp de la tienda (con código de país, ej. 5491123456789)"
        name="whatsappNumber"
        type="tel"
        required
        defaultValue={settings.whatsapp_number}
      />
      <Field label="Avisar poco stock cuando quedan ≤" name="lowStockThreshold" type="number" min={0} required defaultValue={settings.low_stock_threshold} />
      <Feedback state={state} />
      <button disabled={pending} className={primaryButton}>
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
