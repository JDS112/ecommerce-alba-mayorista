"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sortSizes } from "@/lib/sizes";
import type { BuyProduct } from "./NewPurchase";

const schema = z.object({
  supplierId: z.uuid().nullable(),
  branchId: z.uuid(),
  newSupplier: z.string().trim().max(80),
  note: z.string().trim().max(300),
  items: z
    .array(z.object({ variant_id: z.uuid(), quantity: z.number().int().min(1).max(100_000), unit_cost: z.number().int().min(0).max(100_000_000) }))
    .min(1)
    .max(1000),
});

export type PurchaseInput = z.input<typeof schema>;

const ERRORS: Record<string, string> = {
  VARIANTE_INEXISTENTE: "Algún talle se borró mientras cargabas. Recargá la página.",
  PROVEEDOR_INEXISTENTE: "Ese proveedor ya no existe. Recargá la página.",
  USUARIO_INVALIDO: "Tu usuario no está activo.",
  SUCURSAL_INVALIDA: "Esa sucursal está cerrada.",
};

/** Products whose name contains `q`, with their variants, for the "Agregar producto" list. */
export async function searchPurchaseProductsAction(q: string): Promise<BuyProduct[]> {
  await requireAdmin();
  const term = q.trim().slice(0, 80);
  if (!term) return [];
  const { data } = await supabaseAdmin()
    .from("products")
    .select("id, name, cost, variants(id, color, size, stock)")
    .ilike("name", `%${term.replace(/[\\%_]/g, "\\$&")}%`)
    .order("name")
    .limit(20);
  return (data ?? []).map((p) => ({ ...p, variants: [...p.variants].sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size)) }));
}

/** Saves one supplier delivery: creates the supplier if it is new, then stock, movements and costs in one SQL call. */
export async function savePurchaseAction(input: PurchaseInput): Promise<{ ok: true; units: number } | { ok: false; error: string }> {
  const user = await requireAdmin();
  const d = schema.safeParse(input);
  if (!d.success) return { ok: false, error: "Revisá las cantidades y los costos (enteros, cantidad 1 o más)." };
  const { supplierId, branchId, newSupplier, note, items } = d.data;
  if (!supplierId && !newSupplier) return { ok: false, error: "Elegí o escribí el proveedor." };

  const db = supabaseAdmin();
  let supplier = supplierId;
  if (!supplier) {
    const { data, error } = await db.from("suppliers").insert({ name: newSupplier }).select("id").single();
    if (error?.code === "23505") {
      // Same name already saved (case-insensitive): use that one.
      const { data: found } = await db.from("suppliers").select("id").ilike("name", newSupplier.replace(/[\\%_]/g, "\\$&")).maybeSingle();
      supplier = found?.id ?? null;
    } else supplier = data?.id ?? null;
    if (!supplier) return { ok: false, error: "No se pudo guardar el proveedor." };
  }

  const { error } = await db.rpc("register_purchase", { p_supplier_id: supplier, p_items: items, p_note: note, p_user_id: user.id, p_branch_id: branchId });
  if (error) return { ok: false, error: ERRORS[Object.keys(ERRORS).find((k) => error.message.includes(k)) ?? ""] ?? "No se pudo guardar la compra." };

  revalidatePath("/admin/compras");
  revalidatePath("/admin/stock");
  revalidatePath("/admin/productos");
  revalidatePath("/", "layout");
  return { ok: true, units: items.reduce((n, i) => n + i.quantity, 0) };
}
