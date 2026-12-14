import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/admin/ui";
import { InviteForm, StaffList, type StaffRow } from "./StaffManager";

export const metadata: Metadata = { title: "Empleados" };

export default async function EmpleadosPage() {
  const me = await requireAdmin();
  const db = supabaseAdmin();
  const { data } = await db.from("admins").select("user_id, name, role, active, created_at").order("active", { ascending: false }).order("created_at");
  // shortcut: one auth lookup per person; fine for a shop's staff, page it if it ever passes a few dozen.
  const rows: StaffRow[] = await Promise.all(
    (data ?? []).map(async (a) => {
      const { data: u } = await db.auth.admin.getUserById(a.user_id);
      return {
        id: a.user_id,
        name: a.name || u.user?.email?.split("@")[0] || "Sin nombre",
        email: u.user?.email ?? "",
        role: a.role,
        active: a.active,
        pending: !u.user?.last_sign_in_at,
        me: a.user_id === me.id,
      };
    }),
  );

  return (
    <div>
      <PageHeader title="Empleados" sub="Quién entra al panel y qué puede hacer." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <StaffList rows={rows} />
        <InviteForm />
      </div>
    </div>
  );
}
