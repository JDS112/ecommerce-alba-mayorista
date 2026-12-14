"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isValidPhone, normalizePhone } from "@/lib/phone";

export type SettingsState = { error?: string; message?: string } | undefined;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const schema = z.object({
  wholesaleMinQty: z.coerce.number().int().min(1).max(10000),
  whatsappNumber: z.string().trim().refine(isValidPhone),
  storeName: z.string().trim().min(1).max(60),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000),
  weekdayOpen: time,
  weekdayClose: time,
  saturdayOpen: time,
  saturdayClose: time,
  sundays: z.literal("on").optional(),
  sundayOpen: time,
  sundayClose: time,
});

export async function updateSettingsAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  await requireAdmin();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Revisá los valores. El WhatsApp va con código de país y área, ej. 5491123456789." };
  if (d.data.weekdayOpen >= d.data.weekdayClose || d.data.saturdayOpen >= d.data.saturdayClose || d.data.sundayOpen >= d.data.sundayClose)
    return { error: "En el horario, la apertura tiene que ser antes del cierre." };
  const { error } = await supabaseAdmin()
    .from("settings")
    .update({
      wholesale_min_qty: d.data.wholesaleMinQty,
      whatsapp_number: normalizePhone(d.data.whatsappNumber),
      store_name: d.data.storeName,
      low_stock_threshold: d.data.lowStockThreshold,
      weekday_open: d.data.weekdayOpen,
      weekday_close: d.data.weekdayClose,
      saturday_open: d.data.saturdayOpen,
      saturday_close: d.data.saturdayClose,
      sundays: d.data.sundays === "on",
      sunday_open: d.data.sundayOpen,
      sunday_close: d.data.sundayClose,
    })
    .eq("id", 1);
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/", "layout");
  return { message: "Configuración guardada." };
}
