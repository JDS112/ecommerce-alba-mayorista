import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import Link from "next/link";
import { addDays, buildWeek, hoursLabel, isDay, mondayOf, todayAR, type ChangeRow, type TemplateRow } from "@/lib/shifts";
import { getSettings } from "@/lib/settings";
import { staffNames } from "@/lib/staff";
import { PageHeader } from "@/components/admin/ui";
import { ShiftBoard } from "./ShiftBoard";

export const metadata: Metadata = { title: "Turnos" };

export default async function TurnosPage({ searchParams }: PageProps<"/admin/turnos">) {
  await requireAdmin();
  const asked = (await searchParams).semana;
  const today = todayAR();
  const monday = mondayOf(isDay(asked) ? asked : today);
  const db = supabaseAdmin();
  const [{ data: staff }, { data: template }, { data: changes }, settings] = await Promise.all([
    db.from("admins").select("user_id, name").eq("active", true).order("created_at"),
    db.from("shift_template").select("user_id, weekday"),
    db.from("shift_changes").select("day, user_id, works, arrived_at, left_at, note").gte("day", monday).lte("day", addDays(monday, 6)),
    getSettings(),
  ]);
  const names = await staffNames((staff ?? []) as { user_id: string; name: string }[]);
  const people = (staff ?? []).map((s) => ({ id: s.user_id as string, name: names.get(s.user_id as string)! }));
  const week = buildWeek(people, monday, (template ?? []) as TemplateRow[], (changes ?? []) as ChangeRow[], settings);

  return (
    <div>
      <PageHeader
        title="Turnos"
        sub={
          <>
            Quién atiende el local cada día. {hoursLabel(settings)}.{" "}
            <Link href="/admin/configuracion" className="underline hover:text-tinta">
              Cambiar horario
            </Link>
          </>
        }
      />
      <ShiftBoard
        monday={monday}
        today={today}
        people={people}
        days={week.days}
        rows={week.rows}
        sundays={settings.sundays}
        template={(template ?? []) as TemplateRow[]}
      />
    </div>
  );
}
