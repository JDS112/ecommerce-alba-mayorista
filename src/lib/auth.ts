import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createServerSupabase } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";

export type StaffRole = "duena" | "vendedor";
export type Staff = { user: User; role: StaffRole; name: string };

export async function getUser() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** The signed-in panel user and their role; cached per request (layout and page both ask). */
const getStaff = cache(async (): Promise<Staff | null | "anon"> => {
  const user = await getUser();
  if (!user) return "anon";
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
export async function requireAdmin(): Promise<User> {
  const staff = await requireStaff();
  if (staff.role !== "duena") redirect("/admin");
  return staff.user;
}
