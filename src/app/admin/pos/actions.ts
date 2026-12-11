"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderErrorMessage } from "@/lib/db-errors";

const schema = z.object({
  items: z.array(z.object({ variantId: z.uuid(), quantity: z.number() })).min(1).max(200),
  priceType: z.enum(["minorista", "mayorista"]),
  paymentMethod: z.enum(["efectivo", "transferencia", "tarjeta", "otro"]),
  customerId: z.uuid().optional(),
  notes: z.string().trim().max(500).optional(),
});

export type PosInput = z.input<typeof schema>;

export async function posSaleAction(input: PosInput): Promise<{ ok: true; number: number } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá la venta: prendas, tipo de precio y medio de pago." };
  const d = parsed.data;
  const { data, error } = await supabaseAdmin().rpc("place_order", {
    p_origin: "local",
    p_items: d.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_customer: d.customerId ? { id: d.customerId } : null,
    p_delivery_method: null,
    p_notes: d.notes ?? null,
    p_price_type: d.priceType,
    p_payment_method: d.paymentMethod,
    p_auth_user_id: null,
  });
  if (error) return { ok: false, error: orderErrorMessage(error, {}).replace("una de las prendas", "una prenda del ticket") };
  revalidatePath("/admin");
  revalidatePath("/admin/pos");
  revalidatePath("/admin/pedidos");
  return { ok: true, number: (data as { number: number }).number };
}
