"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, MessageCircle, Pencil } from "lucide-react";
import { whatsappUrl } from "@/lib/whatsapp";
import { Feedback, Field, panelBox } from "@/components/admin/ui";
import { inviteLinkAction, inviteStaffAction, resendInviteAction, setStaffActiveAction, setStaffNameAction, setStaffRoleAction, type StaffState } from "./actions";

export type StaffRow = { id: string; name: string; email: string; role: "duena" | "vendedor"; active: boolean; pending: boolean; me: boolean };

const ROLES = [
  { value: "vendedor", label: "Vendedor", help: "Punto de venta, Pedidos, Stock y Clientes. Ve solo sus ventas del día." },
  { value: "duena", label: "Dueña", help: "Todo el panel, incluidos Productos, Configuración y Empleados." },
] as const;

/** The invitation link, ready to copy or to open WhatsApp with a message (they pick the contact there). */
function LinkBox({ link, name }: { link: string; name?: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Hola${name ? ` ${name.split(" ")[0]}` : ""}! Te sumé al panel de Alba. Entrá a este link para crear tu contraseña: ${link}`;
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="space-y-2 rounded-md border border-linea bg-niebla p-3 text-sm">
      <input readOnly value={link} aria-label="Link de invitación" onFocus={(e) => e.target.select()} className="w-full rounded-md border border-linea bg-white px-2 py-1.5 text-xs" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-md border border-borde bg-white px-3 py-1.5 font-medium hover:border-tinta-2">
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? "Copiado" : "Copiar link"}
        </button>
        <a href={whatsappUrl("", text)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-ok px-3 py-1.5 font-semibold text-white hover:opacity-90">
          <MessageCircle size={14} aria-hidden /> Abrir WhatsApp
        </a>
      </div>
      <p className="text-xs text-tinta-2">Sirve una sola vez y vence en una hora. Si se vence, generá otro desde la lista.</p>
    </div>
  );
}

export function StaffList({ rows }: { rows: StaffRow[] }) {
  const [state, setState] = useState<StaffState>();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const run = (fn: () => Promise<StaffState>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setState(r);
      if (!r?.error) after?.();
    });

  return (
    <section className={`${panelBox} !p-0`} aria-labelledby="equipo">
      <h2 id="equipo" className="px-5 pt-5 font-semibold md:px-6">
        Equipo <span className="font-normal text-tinta-2">· {rows.filter((r) => r.active).length} con acceso</span>
      </h2>
      {state && (
        <div className="space-y-2 px-5 pt-3 md:px-6">
          <Feedback state={state} />
          {state.link && <LinkBox link={state.link} name={state.name} />}
        </div>
      )}
      <ul className="mt-2 divide-y divide-linea">
        {rows.map((r) => (
          <li key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 md:px-6 ${r.active ? "" : "bg-niebla/60"}`}>
            <div className="min-w-0 flex-1">
              {editing === r.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = String(new FormData(e.currentTarget).get("name") ?? "");
                    run(() => setStaffNameAction(r.id, name), () => setEditing(null));
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    name="name"
                    defaultValue={r.name}
                    required
                    maxLength={60}
                    autoFocus
                    aria-label={`Nombre de ${r.name}`}
                    onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                    className="h-9 w-56 max-w-full rounded-md border border-borde px-2 text-sm"
                  />
                  <button disabled={pending} className="h-9 rounded-md bg-noche px-3 text-sm font-semibold text-white hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
                    {pending ? "Guardando…" : "Guardar"}
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="text-sm text-tinta-2 hover:text-tinta">
                    Cancelar
                  </button>
                </form>
              ) : (
                <p className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{r.name}</span> {r.me && <span className="text-sm font-normal text-tinta-2">(vos)</span>}
                  <button type="button" onClick={() => setEditing(r.id)} aria-label={`Editar el nombre de ${r.name}`} title="Editar nombre" className="rounded p-1 text-tinta-2 hover:bg-niebla hover:text-tinta">
                    <Pencil size={14} aria-hidden />
                  </button>
                </p>
              )}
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
                  <>
                    <button type="button" disabled={pending} onClick={() => run(() => inviteLinkAction(r.id))} className="font-medium text-hoja hover:underline disabled:opacity-50">
                      Link para WhatsApp
                    </button>
                    <button type="button" disabled={pending} onClick={() => run(() => resendInviteAction(r.id))} className="font-medium text-hoja hover:underline disabled:opacity-50">
                      Reenviar mail
                    </button>
                  </>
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
      {state?.link && <LinkBox link={state.link} name={state.name} />}
      <div className="space-y-2">
        <button name="via" value="email" disabled={pending} className="flex h-11 w-full items-center justify-center rounded-md bg-noche text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
          {pending ? "Creando…" : "Mandar invitación por mail"}
        </button>
        <button
          name="via"
          value="link"
          disabled={pending}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-borde text-sm font-semibold transition-colors hover:border-tinta-2 disabled:opacity-50"
        >
          <MessageCircle size={16} aria-hidden /> Crear link para WhatsApp
        </button>
      </div>
      <p className="text-xs text-tinta-2">Con el link crea su contraseña. Si ya tiene cuenta en la tienda, entra con la suya.</p>
    </form>
  );
}
