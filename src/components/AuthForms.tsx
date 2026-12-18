"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  updatePasswordAction,
  updateProfileAction,
  type FormState,
} from "@/app/(tienda)/cuenta/actions";

import { buttonPrimary, fieldClass as inputClass } from "@/components/store-ui";

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input className={inputClass} {...props} />
    </label>
  );
}

function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <p role="alert" className="rounded-sm bg-error-suave p-3 text-sm text-error">{state.error}</p>;
  if (state?.message) return <p role="status" className="rounded-sm bg-ok-suave p-3 text-sm text-ok">{state.message}</p>;
  return null;
}

const button = `${buttonPrimary} w-full`;

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Contraseña" name="password" type="password" required autoComplete="current-password" />
      <p className="-mt-2 text-right text-sm">
        <Link href="/recuperar" className="text-tinta-2 underline">¿Olvidaste tu contraseña?</Link>
      </p>
      <Feedback state={state} />
      <button disabled={pending} className={button}>{pending ? "Ingresando…" : "Ingresar"}</button>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email de tu cuenta" name="email" type="email" required autoComplete="email" />
      <Feedback state={state} />
      <button disabled={pending} className={button}>{pending ? "Enviando…" : "Mandarme el link"}</button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(updatePasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Contraseña nueva (mínimo 8 caracteres)" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      <Field label="Repetila" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
      <Feedback state={state} />
      <button disabled={pending} className={button}>{pending ? "Guardando…" : "Guardar contraseña"}</button>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(registerAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Nombre y apellido" name="name" required minLength={2} maxLength={80} autoComplete="name" />
      <Field label="WhatsApp (con código de área)" name="phone" type="tel" required autoComplete="tel" />
      <Field label="Localidad / Provincia" name="city" required minLength={2} maxLength={80} autoComplete="address-level2" />
      <Field label="Email" name="email" type="email" required autoComplete="email" />
      <Field label="Contraseña (mínimo 8 caracteres)" name="password" type="password" required minLength={8} autoComplete="new-password" />
      <Feedback state={state} />
      <button disabled={pending} className={button}>{pending ? "Creando…" : "Crear cuenta"}</button>
    </form>
  );
}

export function ProfileForm({ defaults }: { defaults: { name: string; phone: string; city: string } }) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Nombre y apellido" name="name" required defaultValue={defaults.name} />
      <Field label="WhatsApp" name="phone" type="tel" required defaultValue={defaults.phone} />
      <Field label="Localidad / Provincia" name="city" required defaultValue={defaults.city} />
      <Feedback state={state} />
      <button disabled={pending} className={button}>{pending ? "Guardando…" : "Guardar datos"}</button>
    </form>
  );
}
