"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { ProfileForm } from "@/components/AuthForms";

type Details = { name: string; phone: string; city: string };

/** Reads as a short record; "Editar" swaps in the form. Starts open when data is missing, since checkout needs it. */
export function AccountDetails({ details }: { details: Details }) {
  const missing = !details.name || !details.phone || !details.city;
  const [editing, setEditing] = useState(missing);

  if (editing)
    return (
      <div className="space-y-3">
        {missing && <p className="text-sm text-tinta-2">Completá tus datos para que podamos coordinar tus pedidos.</p>}
        <ProfileForm defaults={details} />
        {!missing && (
          <button type="button" onClick={() => setEditing(false)} className="text-sm text-tinta-2 underline hover:text-tinta">
            Cancelar
          </button>
        )}
      </div>
    );

  return (
    <div className="space-y-4">
      <dl className="space-y-3 text-sm">
        {(
          [
            ["Nombre", details.name],
            ["WhatsApp", details.phone],
            ["Localidad", details.city],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-tinta-2">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex items-center gap-2 rounded-sm border border-borde bg-white px-3 py-2 text-sm font-medium transition-colors hover:border-tinta-2"
      >
        <Pencil size={14} aria-hidden /> Editar datos
      </button>
    </div>
  );
}
