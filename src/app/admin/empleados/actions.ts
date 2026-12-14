"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type StaffState = { error?: string; message?: string } | undefined;

const role = z.enum(["duena", "vendedor"]);
const inviteSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.email().trim().toLowerCase(),
  role,
});

// Where the invitation email lands: the page that lets them choose a password.
const redirectTo = () => `${process.env.NEXT_PUBLIC_SITE_URL}/auth/invitacion`;
const alreadyRegistered = (e: { code?: string; message: string }) => e.code === "email_exists" || /already (been )?registered/i.test(e.message);

/** Invites by email. Someone who already has a store account just gets the role and signs in with their own password. */
export async function inviteStaffAction(_: StaffState, form: FormData): Promise<StaffState> {
  const me = await requireAdmin();
  const d = inviteSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Completá el nombre y un email válido." };
  if (d.data.email === me.email?.toLowerCase()) return { error: "Ese es tu propio email." };

  const auth = supabaseAdmin().auth.admin;
  let userId: string;
  let emailed = true;
  const invited = await auth.inviteUserByEmail(d.data.email, { data: { name: d.data.name }, redirectTo: redirectTo() });
  if (invited.data.user) {
    userId = invited.data.user.id;
  } else if (invited.error && alreadyRegistered(invited.error)) {
    // generateLink sends nothing; it is only the documented way to look a user up by email. The link is discarded.
    const found = await auth.generateLink({ type: "magiclink", email: d.data.email });
    if (!found.data.user) return { error: "No se pudo encontrar esa cuenta. Probá de nuevo." };
    userId = found.data.user.id;
    emailed = false;
  } else {
    return { error: "No se pudo mandar la invitación. Revisá en Supabase que el envío de mails esté configurado (Authentication → Emails)." };
  }

  const { error } = await supabaseAdmin().from("admins").upsert({ user_id: userId, name: d.data.name, role: d.data.role, active: true });
  if (error) return { error: "No se pudo guardar el empleado. Probá de nuevo." };
  revalidatePath("/admin/empleados");
  return {
    message: emailed
      ? `Le mandamos la invitación a ${d.data.email}. Tiene que abrir el mail y crear su contraseña.`
      : `${d.data.email} ya tenía cuenta en la tienda: que entre con su contraseña de siempre y va a ver el panel.`,
  };
}

const idSchema = z.uuid();

/** Changes someone else's role or access. Nobody can change their own, so there is always an owner left. */
async function updateOther(userId: string, patch: { role?: string; active?: boolean }): Promise<StaffState> {
  const me = await requireAdmin();
  if (!idSchema.safeParse(userId).success) return { error: "Pedido inválido." };
  if (userId === me.id) return { error: "No podés cambiar tu propio acceso." };
  const { error } = await supabaseAdmin().from("admins").update(patch).eq("user_id", userId);
  if (error) return { error: "No se pudo guardar. Probá de nuevo." };
  revalidatePath("/admin/empleados");
  return { message: "Listo." };
}

export async function setStaffRoleAction(userId: string, next: string): Promise<StaffState> {
  if (!role.safeParse(next).success) return { error: "Rol inválido." };
  return updateOther(userId, { role: next });
}

export async function setStaffActiveAction(userId: string, active: boolean): Promise<StaffState> {
  return updateOther(userId, { active: active === true });
}

/** Sends the invitation again to someone who never signed in. */
export async function resendInviteAction(userId: string): Promise<StaffState> {
  await requireAdmin();
  if (!idSchema.safeParse(userId).success) return { error: "Pedido inválido." };
  const auth = supabaseAdmin().auth.admin;
  const { data } = await auth.getUserById(userId);
  if (!data.user?.email) return { error: "No se encontró el usuario." };
  if (data.user.last_sign_in_at) return { error: "Ya entró al panel: no hace falta reenviar." };
  const { error } = await auth.inviteUserByEmail(data.user.email, { redirectTo: redirectTo() });
  if (error) return { error: "No se pudo reenviar. Revisá el envío de mails en Supabase." };
  return { message: `Invitación reenviada a ${data.user.email}.` };
}
