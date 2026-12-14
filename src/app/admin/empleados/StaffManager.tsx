"use client";

import { useActionState, useState, useTransition } from "react";
import { Feedback, Field, panelBox } from "@/components/admin/ui";
import { inviteStaffAction, resendInviteAction, setStaffActiveAction, setStaffRoleAction, type StaffState } from "./actions";

export type StaffRow = { id: string; name: string; email: string; role: "duena" | "vendedor"; active: boolean; pending: boolean; me: boolean };

const ROLES = [
  { value: "vendedor", label: "Vendedor", help: "Punto de venta, Pedidos, Stock y Clientes. Ve solo sus ventas del día." },
  { value: "duena", label: "Dueña", help: "Todo el panel, incluidos Productos, Configuración y Empleados." },
] as const;

export function StaffList({ rows }: { rows: StaffRow[] }) {
  const [state, setState] = useState<StaffState>();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<StaffState>) => start(async () => setState(await fn()));

  return (
    <section className={`${panelBox} !p-0`} aria-labelledby="equipo">
      <h2 id="equipo" className="px-5 pt-5 font-semibold md:px-6">
        Equipo <span className="font-normal text-tinta-2">· {rows.filter((r) => r.active).length} con acceso</span>
      </h2>
      {state && (
        <div className="px-5 pt-3 md:px-6">
          <Feedback state={state} />
        </div>
      )}
      <ul className="mt-2 divide-y divide-linea">
        {rows.map((r) => (
          <li key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 md:px-6 ${r.active ? "" : "bg-niebla/60"}`}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {r.name} {r.me && <span className="text-sm font-normal text-tinta-2">(vos)</span>}
              </p>
              <p className="truncate text-sm text-tinta-2">
                {r.email}
                {!r.active ? " · De baja" : r.pending ? " · Invitación sin aceptar" : ""}
              </p>
            </div>
            {r.me ? (
              <span className="text-sm text-tinta-2">{r.role === "duena" ? "Dueña" : "Vendedor"}</span>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <select
                  aria-label={`Rol de ${r.name}`}
                  value={r.role}
                  disabled={pending || !r.active}
                  onChange={(e) => run(() => setStaffRoleAction(r.id, e.target.value))}
                  className="h-9 rounded-md border border-borde bg-white px-2 disabled:opacity-50"
                >
                  {ROLES.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
                {r.active && r.pending && (
                  <button type="button" disabled={pending} onClick={() => run(() => resendInviteAction(r.id))} className="font-medium text-hoja hover:underline disabled:opacity-50">
                    Reenviar invitación
                  </button>
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => setStaffActiveAction(r.id, !r.active))}
                  className={`font-medium hover:underline disabled:opacity-50 ${r.active ? "text-error" : "text-hoja"}`}
                >
                  {r.active ? "Dar de baja" : "Reactivar"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="border-t border-linea px-5 py-3 text-xs text-tinta-2 md:px-6">
        Dar de baja le quita el acceso al panel al instante. Sus ventas quedan registradas con su nombre y lo podés reactivar cuando quieras.
      </p>
    </section>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteStaffAction, undefined);
  const [role, setRole] = useState<StaffRow["role"]>("vendedor");
  return (
    <form action={action} className={`${panelBox} space-y-4`} aria-labelledby="invitar">
      <h2 id="invitar" className="font-semibold">
        Sumar a alguien
      </h2>
      <Field label="Nombre" name="name" required maxLength={60} autoComplete="off" />
      <Field label="Email" name="email" type="email" required autoComplete="off" />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Rol</legend>
        <div className="space-y-2">
          {ROLES.map((x) => (
            <label key={x.value} className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm transition-colors ${role === x.value ? "border-noche bg-niebla" : "border-linea hover:border-borde"}`}>
              <input type="radio" name="role" value={x.value} checked={role === x.value} onChange={() => setRole(x.value)} className="mt-0.5" />
              <span>
                <span className="block font-medium">{x.label}</span>
                <span className="block text-tinta-2">{x.help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Feedback state={state} />
      <button disabled={pending} className="flex h-11 w-full items-center justify-center rounded-md bg-noche text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
        {pending ? "Mandando…" : "Mandar invitación"}
      </button>
      <p className="text-xs text-tinta-2">Le llega un mail para crear su contraseña. Si ya tiene cuenta en la tienda, entra con la suya.</p>
    </form>
  );
}
