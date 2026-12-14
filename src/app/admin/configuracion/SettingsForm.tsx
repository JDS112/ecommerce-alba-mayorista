"use client";

import { startTransition, useActionState, useState } from "react";
import type { Settings } from "@/lib/settings";
import { updateSettingsAction } from "./actions";
import { Feedback, Field, inputClass, primaryButton } from "@/components/admin/ui";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState(updateSettingsAction, undefined);
  const [sundays, setSundays] = useState(settings.sundays);
  return (
    <form
      // Submitted by hand instead of action={…}: React resets a form after its action, which unticked the
      // controlled Domingos box while its hours stayed visible. This also keeps what was typed when saving fails.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4 rounded-2xl bg-white p-5"
    >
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
      <fieldset className="space-y-3 border-t border-linea pt-4">
        <legend className="float-left mb-1 w-full font-medium">Horario del local</legend>
        <p className="clear-both text-sm text-tinta-2">Lo usan los Turnos para armar la semana y calcular horas extra.</p>
        {(
          [
            ["Lunes a viernes", "weekdayOpen", "weekdayClose", settings.weekday_open, settings.weekday_close],
            ["Sábados", "saturdayOpen", "saturdayClose", settings.saturday_open, settings.saturday_close],
          ] as const
        ).map(([label, open, close, from, to]) => (
          <div key={open} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm sm:grid-cols-[7.5rem_minmax(0,1fr)_auto_minmax(0,1fr)]">
            <span className="col-span-3 font-medium sm:col-span-1">{label}</span>
            <input type="time" name={open} required step={900} defaultValue={from} aria-label={`${label}: abre`} className={inputClass} />
            <span className="text-tinta-2">a</span>
            <input type="time" name={close} required step={900} defaultValue={to} aria-label={`${label}: cierra`} className={inputClass} />
          </div>
        ))}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm sm:grid-cols-[7.5rem_minmax(0,1fr)_auto_minmax(0,1fr)]">
          <label className="col-span-3 flex items-center gap-2 font-medium sm:col-span-1">
            <input type="checkbox" name="sundays" checked={sundays} onChange={(e) => setSundays(e.target.checked)} className="size-4" />
            Domingos
          </label>
          {/* Hidden while closed, but still sent so the saved hours stay for when they reopen. */}
          <input type={sundays ? "time" : "hidden"} name="sundayOpen" required step={900} defaultValue={settings.sunday_open} aria-label="Domingos: abre" className={inputClass} />
          {sundays ? <span className="text-tinta-2">a</span> : <span className="col-span-3 text-tinta-2 sm:col-span-3">Cerrado</span>}
          <input type={sundays ? "time" : "hidden"} name="sundayClose" required step={900} defaultValue={settings.sunday_close} aria-label="Domingos: cierra" className={inputClass} />
        </div>
      </fieldset>
      <Feedback state={state} />
      <button disabled={pending} className={primaryButton}>
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
