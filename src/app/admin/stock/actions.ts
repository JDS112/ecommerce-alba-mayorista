"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { needsNote, stockDelta } from "@/lib/stock";

export type StockState = { error?: string; message?: string } | undefined;

const schema = z.object({
  variantId: z.uuid(),
  mode: z.enum(["in", "out", "count"]),
  qty: z.coerce.number().int().min(0).max(100000),
  reason: z.string().trim().min(1).max(60),
  note: z.string().trim().max(200).default(""),
});

export async function adjustStockAction(_: StockState, form: FormData): Promise<StockState> {
  const { user } = await requireStaff();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Revisá la cantidad y el motivo." };
  const { variantId, mode, qty, reason, note } = d.data;
  if (mode !== "count" && qty < 1) return { error: "La cantidad tiene que ser 1 o más." };
  if (needsNote(reason) && !note) return { error: "Contá en la nota qué pasó." };

  const db = supabaseAdmin();
  const { data: v } = await db.from("variants").select("stock").eq("id", variantId).maybeSingle();
  if (!v) return { error: "Ese talle ya no existe." };
  // shortcut: conteo reads then adjusts in two calls; a sale landing in between would be overwritten by the count. Fine for one admin counting; move into SQL if several people count at once.
  const delta = stockDelta(mode, qty, v.stock);
  if (delta === 0) return { message: `El stock ya era ${v.stock}; no se registró nada.` };

  const { data, error } = await db.rpc("adjust_stock", { p_variant_id: variantId, p_delta: delta, p_note: note ? `${reason} — ${note}` : reason, p_user_id: user.id });
  if (error) return { error: error.message.startsWith("STOCK_NEGATIVO") ? `No alcanza: hay ${v.stock} y la salida es de ${qty}.` : "No se pudo guardar. Probá de nuevo." };
  revalidatePath("/admin/stock");
  revalidatePath("/", "layout");
  return { message: `Guardado. Stock: ${v.stock} → ${data}` };
}

const zeroSchema = z.object({
  productId: z.uuid(),
  reason: z.string().trim().min(1).max(60),
  note: z.string().trim().max(200).default(""),
});

/** Leaves every variant of one product at 0, one logged movement per variant, all with the same reason. */
export async function zeroProductStockAction(_: StockState, form: FormData): Promise<StockState> {
  const { user } = await requireStaff();
  const d = zeroSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Elegí un motivo." };
  const { productId, reason, note } = d.data;
  if (needsNote(reason) && !note) return { error: "Contá en la nota qué pasó." };

  const db = supabaseAdmin();
  const { data: variants, error } = await db.from("variants").select("id, stock").eq("product_id", productId).gt("stock", 0);
  if (error) return { error: "No se pudo leer el stock. Probá de nuevo." };
  if (!variants.length) return { message: "Ya estaba todo en 0." };

  // shortcut: one adjust_stock call per variant, not one transaction; if a call fails the others stay applied and the message says how many. Move into one SQL function if partial results ever matter.
  const text = note ? `${reason} — ${note}` : reason;
  const results = await Promise.all(variants.map((v) => db.rpc("adjust_stock", { p_variant_id: v.id, p_delta: -v.stock, p_note: text, p_user_id: user.id })));
  const failed = results.filter((r) => r.error).length;
  const units = variants.reduce((n, v, i) => n + (results[i].error ? 0 : v.stock), 0);
  revalidatePath("/admin/stock");
  revalidatePath("/", "layout");
  if (failed) return { error: `Se vaciaron ${variants.length - failed} talles; ${failed} cambiaron mientras tanto. Revisalos y volvé a intentar.` };
  return { message: `Listo: ${variants.length} talles en 0 (${units} prendas).` };
}
