"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { safeNext } from "@/lib/safe-next";

export type FormState = { error?: string; message?: string } | undefined;

const profile = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().refine(isValidPhone),
  city: z.string().trim().min(2).max(80),
});

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: error.code === "email_not_confirmed" ? "Confirmá tu email antes de ingresar." : "Email o contraseña incorrectos." };
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const data = profile
    .extend({ email: z.email(), password: z.string().min(8).max(72) })
    .safeParse(Object.fromEntries(form));
  if (!data.success) return { error: "Revisá los datos. La contraseña debe tener al menos 8 caracteres." };
  const d = data.data;
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await createServerSupabase();
  const { data: signUp, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !signUp.user) return { error: error?.code === "user_already_exists" ? "Ese email ya tiene una cuenta." : "No pudimos crear la cuenta." };

  await supabaseAdmin()
    .from("customers")
    .upsert({ auth_user_id: signUp.user.id, name: d.name, phone: normalizePhone(d.phone), city: d.city, email: d.email }, { onConflict: "auth_user_id" });

  if (!signUp.session) return { message: "Te enviamos un email para confirmar tu cuenta." };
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
