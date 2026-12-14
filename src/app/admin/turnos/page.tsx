import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { addDays, buildWeek, isDay, mondayOf, todayAR, type ChangeRow, type TemplateRow } from "@/lib/shifts";
import { PageHeader } from "@/components/admin/ui";
import { ShiftBoard } from "./ShiftBoard";

export const metadata: Metadata = { title: "Turnos" };

export default async function TurnosPage({ searchParams }: PageProps<"/admin/turnos">) {
  await requireAdmin();
  const asked = (await searchParams).semana;
  const today = todayAR();
  const monday = mondayOf(isDay(asked) ? asked : today);
  const db = supabaseAdmin();
  const [{ data: staff }, { data: template }, { data: changes }] = await Promise.all([
    db.from("admins").select("user_id, name").eq("active", true).order("created_at"),
    db.from("shift_template").select("user_id, weekday"),
    db.from("shift_changes").select("day, user_id, works, left_at, note").gte("day", monday).lte("day", addDays(monday, 5)),
  ]);
  const people = (staff ?? []).map((s) => ({ id: s.user_id as string, name: (s.name as string) || "Sin nombre" }));
  const week = buildWeek(people, monday, (template ?? []) as TemplateRow[], (changes ?? []) as ChangeRow[]);

  return (
    <div>
      <PageHeader title="Turnos" sub="Quién atiende el local cada día. Lunes a viernes de 8 a 17, sábados de 8 a 15." />
      <ShiftBoard
        monday={monday}
        today={today}
        people={people}
        days={week.days}
        rows={week.rows}
        template={(template ?? []) as TemplateRow[]}
      />
    </div>
  );
}
