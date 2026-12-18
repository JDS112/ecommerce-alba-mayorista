import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";

export type StaffRole = "duena" | "vendedor";
/** Panel user from the verified session token: only what the panel uses. */
export type StaffUser = { id: string; email?: string };
export type Staff = { user: StaffUser; role: StaffRole; name: string };

export async function getUser() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** The signed-in panel user and their role; cached per request (layout and page both ask). */
// getClaims verifies the token locally against the project's signing keys (ES256): no Auth round trip per page.
// A deactivated member is still blocked by admins.active below on every request.
const getStaff = cache(async (): Promise<Staff | null | "anon"> => {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims?.sub) return "anon";
  const user: StaffUser = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
  const { data } = await supabaseAdmin().from("admins").select("role, name, active").eq("user_id", user.id).maybeSingle();
  if (!data?.active) return null;
  return { user, role: data.role as StaffRole, name: data.name || user.email?.split("@")[0] || "Equipo" };
});

/** Pages and actions a vendedor may use too (Resumen, Punto de venta, Pedidos, Stock, Clientes). */
export async function requireStaff(): Promise<Staff> {
  const staff = await getStaff();
  if (staff === "anon") redirect("/ingresar?next=/admin");
  if (!staff) notFound();
  return staff;
}

/** Owner-only pages and actions (Productos, Imágenes, Configuración, Empleados, cancelling orders, editing customers). */
export async function requireAdmin(): Promise<StaffUser> {
  const staff = await requireStaff();
  if (staff.role !== "duena") redirect("/admin");
  return staff.user;
}
