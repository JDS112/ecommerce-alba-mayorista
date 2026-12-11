"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type StockState = { error?: string; message?: string } | undefined;

const schema = z.object({
  variantId: z.uuid(),
  qty: z.coerce.number().int().min(1).max(100000),
  dir: z.enum(["in", "out"]),
  note: z.string().trim().min(1).max(200),
});

export async function adjustStockAction(_: StockState, form: FormData): Promise<StockState> {
  await requireAdmin();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Cantidad (entero ≥ 1) y motivo son obligatorios." };
  const delta = d.data.dir === "in" ? d.data.qty : -d.data.qty;
  const { data, error } = await supabaseAdmin().rpc("adjust_stock", { p_variant_id: d.data.variantId, p_delta: delta, p_note: d.data.note });
  if (error) return { error: error.message.startsWith("STOCK_NEGATIVO") ? "El stock no puede quedar negativo." : "No se pudo ajustar." };
  revalidatePath("/admin/stock");
  revalidatePath("/", "layout");
  return { message: `Stock actual: ${data}` };
}
