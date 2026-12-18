"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { safeNext } from "@/lib/safe-next";
import { ensureCustomer, profileSchema as profile } from "@/lib/customers";

export type FormState = { error?: string; message?: string } | undefined;

const password = z.string().min(8).max(72);

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: error.code === "email_not_confirmed" ? "Confirmá tu email antes de ingresar." : "Email o contraseña incorrectos." };
  // Covers accounts confirmed from another device, where /auth/callback could not open the session.
  await ensureCustomer(data.user);
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const data = profile.extend({ email: z.email(), password }).safeParse(Object.fromEntries(form));
  if (!data.success) return { error: "Revisá los datos. La contraseña debe tener al menos 8 caracteres." };
  const d = data.data;
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await createServerSupabase();
  // The profile travels in user_metadata; the customer row is created once the email is confirmed
  // (/auth/callback or the first login), so unconfirmed sign-ups leave nothing in Clientes.
  const { data: signUp, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
      data: { name: d.name, phone: normalizePhone(d.phone), city: d.city },
    },
  });
  if (error || !signUp.user) return { error: error?.code === "user_already_exists" ? "Ese email ya tiene una cuenta." : "No pudimos crear la cuenta." };

  // With email confirmation on, Supabase answers the same for new and already-registered emails.
  if (!signUp.session) return { message: "Te enviamos un email para confirmar tu cuenta. Si ya tenías una, ingresá o recuperá tu contraseña." };
  if (!(await ensureCustomer(signUp.user))) return { error: "Creamos tu cuenta, pero no pudimos guardar tus datos. Cargalos en Mi cuenta." };
  redirect(next);
}

export async function updateProfileAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/cuenta");
  const data = profile.safeParse(Object.fromEntries(form));
  if (!data.success) return { error: "Revisá los datos." };
  // Scoped to the session user; service role so a missing customer row gets created too.
  const { error } = await supabaseAdmin()
    .from("customers")
    .upsert(
      { auth_user_id: user.id, name: data.data.name, phone: normalizePhone(data.data.phone), city: data.data.city, email: user.email },
      { onConflict: "auth_user_id" },
    );
  if (error) return { error: "No pudimos guardar los cambios." };
  revalidatePath("/cuenta");
  return { message: "Datos guardados." };
}

export async function signOutAction() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}

/** Always the same answer, so the form doesn't reveal which emails have an account. */
export async function requestPasswordResetAction(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "Escribí un email válido." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/nueva-clave`,
  });
  if (error?.code === "over_email_send_rate_limit") return { error: "Pediste muchos links seguidos. Esperá unos minutos y probá de nuevo." };
  return { message: "Si hay una cuenta con ese email, te mandamos un link para elegir una contraseña nueva. Abrilo en este mismo dispositivo." };
}

/** Second step of the reset: the link from the email opened a session, now the new password. */
export async function updatePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "El link venció o ya se usó. Pedí uno nuevo." };
  const pw = password.safeParse(String(form.get("password") ?? ""));
  if (!pw.success) return { error: "La contraseña debe tener entre 8 y 72 caracteres." };
  if (pw.data !== String(form.get("confirm") ?? "")) return { error: "Las contraseñas no coinciden." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return { error: error.code === "same_password" ? "Elegí una contraseña distinta a la anterior." : "No pudimos cambiar la contraseña. Probá de nuevo." };
  redirect("/cuenta");
}
