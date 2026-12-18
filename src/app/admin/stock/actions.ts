"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { needsNote, stockDelta } from "@/lib/stock";

export type StockState = { error?: string; message?: string } | undefined;

function refresh() {
  revalidatePath("/admin/stock");
  revalidatePath("/admin/pos");
  revalidatePath("/", "layout");
}

/** Units of one variant on one branch's shelf (0 if it never had any). */
async function shelf(variantId: string, branchId: string) {
  const { data } = await supabaseAdmin().from("branch_stock").select("stock").eq("variant_id", variantId).eq("branch_id", branchId).maybeSingle();
  return data?.stock ?? 0;
}

function adjustError(message: string, have: number, qty: number) {
  if (message.includes("STOCK_RESERVADO")) return "Esas prendas están reservadas por pedidos web sin sucursal asignada. Asigná o cancelá esos pedidos primero.";
  if (message.includes("STOCK_NEGATIVO")) return `No alcanza: en esa sucursal hay ${have} y la salida es de ${qty}.`;
  if (message.includes("SUCURSAL_INVALIDA")) return "Esa sucursal está cerrada.";
  return "No se pudo guardar. Probá de nuevo.";
}

const schema = z.object({
  variantId: z.uuid(),
  branchId: z.uuid(),
  mode: z.enum(["in", "out", "count"]),
  qty: z.coerce.number().int().min(0).max(100000),
  reason: z.string().trim().min(1).max(60),
  note: z.string().trim().max(200).default(""),
});

export async function adjustStockAction(_: StockState, form: FormData): Promise<StockState> {
  const { user } = await requireStaff();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Revisá la sucursal, la cantidad y el motivo." };
  const { variantId, branchId, mode, qty, reason, note } = d.data;
  if (mode !== "count" && qty < 1) return { error: "La cantidad tiene que ser 1 o más." };
  if (needsNote(reason) && !note) return { error: "Contá en la nota qué pasó." };

  // shortcut: conteo reads then adjusts in two calls; a sale landing in between would be overwritten by the count. Fine for one person counting; move into SQL if several people count at once.
  const have = await shelf(variantId, branchId);
  const delta = stockDelta(mode, qty, have);
  if (delta === 0) return { message: `En esa sucursal ya había ${have}; no se registró nada.` };

  const { data, error } = await supabaseAdmin().rpc("adjust_stock", {
    p_variant_id: variantId,
    p_delta: delta,
    p_note: note ? `${reason} — ${note}` : reason,
    p_user_id: user.id,
    p_branch_id: branchId,
  });
  if (error) return { error: adjustError(error.message, have, qty) };
  refresh();
  return { message: `Guardado. En la sucursal: ${have} → ${data}` };
}

const transferSchema = z.object({
  variantId: z.uuid(),
  from: z.uuid(),
  to: z.uuid(),
  qty: z.coerce.number().int().min(1).max(100000),
});

export async function transferStockAction(_: StockState, form: FormData): Promise<StockState> {
  const { user } = await requireStaff();
  const d = transferSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Elegí las dos sucursales y una cantidad de 1 o más." };
  const { variantId, from, to, qty } = d.data;
  if (from === to) return { error: "Elegí dos sucursales distintas." };
  const { error } = await supabaseAdmin().rpc("transfer_stock", { p_variant_id: variantId, p_from: from, p_to: to, p_qty: qty, p_user_id: user.id });
  if (error) {
    if (error.message.includes("STOCK_SUCURSAL")) return { error: `No alcanza: en la sucursal de origen hay ${await shelf(variantId, from)}.` };
    if (error.message.includes("SUCURSAL_INVALIDA")) return { error: "Una de las sucursales está cerrada." };
    return { error: "No se pudo pasar. Probá de nuevo." };
  }
  refresh();
  return { message: `Listo: ${qty} ${qty === 1 ? "prenda pasó" : "prendas pasaron"} de sucursal.` };
}

const zeroSchema = z.object({
  productId: z.uuid(),
  branchId: z.uuid(),
  reason: z.string().trim().min(1).max(60),
  note: z.string().trim().max(200).default(""),
});

/** Leaves every variant of one product at 0 in one branch, one logged movement per variant, all with the same reason. */
export async function zeroProductStockAction(_: StockState, form: FormData): Promise<StockState> {
  const { user } = await requireStaff();
  const d = zeroSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Elegí un motivo." };
  const { productId, branchId, reason, note } = d.data;
  if (needsNote(reason) && !note) return { error: "Contá en la nota qué pasó." };

  const db = supabaseAdmin();
  const { data: rows, error } = await db.from("branch_stock").select("variant_id, stock, variants!inner(product_id)").eq("branch_id", branchId).eq("variants.product_id", productId).gt("stock", 0);
  if (error) return { error: "No se pudo leer el stock. Probá de nuevo." };
  if (!rows.length) return { message: "Ya estaba todo en 0." };

  // shortcut: one adjust_stock call per variant, not one transaction; if a call fails the others stay applied and the message says how many. Move into one SQL function if partial results ever matter.
  const text = note ? `${reason} — ${note}` : reason;
  const results = await Promise.all(rows.map((r) => db.rpc("adjust_stock", { p_variant_id: r.variant_id, p_delta: -r.stock, p_note: text, p_user_id: user.id, p_branch_id: branchId })));
  const failed = results.filter((r) => r.error);
  const units = rows.reduce((n, r, i) => n + (results[i].error ? 0 : r.stock), 0);
  refresh();
  if (failed.length) {
    const reserved = failed.some((r) => r.error!.message.includes("STOCK_RESERVADO"));
    return { error: `Se vaciaron ${rows.length - failed.length} talles; ${failed.length} no${reserved ? ", porque están reservados por pedidos web sin sucursal" : ": cambiaron mientras tanto"}.` };
  }
  return { message: `Listo: ${rows.length} talles en 0 (${units} prendas).` };
}
