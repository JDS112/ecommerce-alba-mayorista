"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hoursOf, isDay, opensOn, weekdayOf } from "@/lib/shifts";
import { getSettings } from "@/lib/settings";

export type ShiftResult = { ok: true } | { ok: false; error: string };

const userId = z.uuid();
const weekday = z.number().int().min(0).max(6);
const day = z.string().refine(isDay);

const done = (error: unknown): ShiftResult => {
  if (error) return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
  revalidatePath("/admin/turnos");
  revalidatePath("/admin");
  return { ok: true };
};

/** Fixed week: does this person work on this weekday? */
export async function setTemplateAction(user: string, wd: number, works: boolean): Promise<ShiftResult> {
  await requireAdmin();
  if (!userId.safeParse(user).success || !weekday.safeParse(wd).success) return { ok: false, error: "Pedido inválido." };
  const t = supabaseAdmin().from("shift_template");
  const { error } = works ? await t.upsert({ user_id: user, weekday: wd }) : await t.delete().eq("user_id", user).eq("weekday", wd);
  return done(error);
}

const changeSchema = z.object({
  day,
  userId,
  works: z.boolean(),
  arrivedAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  leftAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
  note: z.string().trim().max(200),
});

/** One-day change: day off, cover, or other times (late arrival, early leave, overtime). */
export async function saveChangeAction(input: z.input<typeof changeSchema>): Promise<ShiftResult> {
  await requireAdmin();
  const d = changeSchema.safeParse(input);
  if (!d.success) return { ok: false, error: "Revisá los datos del cambio." };
  const wd = weekdayOf(d.data.day);
  const settings = await getSettings();
  if (!opensOn(wd, settings)) return { ok: false, error: "Los domingos el local está cerrado. Podés abrirlos en Configuración." };
  const { from, to } = hoursOf(wd, settings);
  // Times equal to the shop's hours are stored as null ("as the shop"), so a later change of hours still applies.
  const arrivedAt = d.data.works && d.data.arrivedAt !== from ? d.data.arrivedAt : null;
  const leftAt = d.data.works && d.data.leftAt !== to ? d.data.leftAt : null;
  if ((arrivedAt ?? from) >= (leftAt ?? to)) return { ok: false, error: "La hora de entrada tiene que ser antes de la de salida." };
  const { error } = await supabaseAdmin()
    .from("shift_changes")
    .upsert({ day: d.data.day, user_id: d.data.userId, works: d.data.works, arrived_at: arrivedAt, left_at: leftAt, note: d.data.note || null });
  return done(error);
}

/** Back to what the fixed week says for that day. */
export async function clearChangeAction(d: string, user: string): Promise<ShiftResult> {
  await requireAdmin();
  if (!day.safeParse(d).success || !userId.safeParse(user).success) return { ok: false, error: "Pedido inválido." };
  const { error } = await supabaseAdmin().from("shift_changes").delete().eq("day", d).eq("user_id", user);
  return done(error);
}
