"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderErrorMessage } from "@/lib/db-errors";

const schema = z.object({
  items: z.array(z.object({ variantId: z.uuid(), quantity: z.number() })).min(1).max(200),
  priceType: z.enum(["minorista", "mayorista"]),
  paymentMethod: z.enum(["efectivo", "transferencia", "tarjeta", "otro"]),
  customerId: z.uuid().optional(),
  notes: z.string().trim().max(500).optional(),
  discount: z
    .object({ kind: z.enum(["porcentaje", "monto"]), value: z.number().min(0) })
    .refine((d) => (d.kind === "porcentaje" ? d.value <= 100 : Number.isInteger(d.value)))
    .optional(),
});

export type PosInput = z.input<typeof schema>;

export async function posSaleAction(input: PosInput): Promise<{ ok: true; number: number; total: number } | { ok: false; error: string }> {
  const { user } = await requireStaff();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá la venta: prendas, tipo de precio, medio de pago y descuento." };
  const d = parsed.data;
  // Sale, discount and seller in one transaction (supabase/migrations/0007_staff.sql).
  const { data, error } = await supabaseAdmin().rpc("place_local_sale", {
    p_items: d.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_customer: d.customerId ? { id: d.customerId } : null,
    p_notes: d.notes ?? null,
    p_price_type: d.priceType,
    p_payment_method: d.paymentMethod,
    p_discount_kind: d.discount?.value ? d.discount.kind : "ninguno",
    p_discount_value: d.discount?.value ?? 0,
    p_seller_id: user.id,
  });
  if (error) return { ok: false, error: orderErrorMessage(error, {}).replace("una de las prendas", "una prenda del ticket") };
  revalidatePath("/admin");
  revalidatePath("/admin/pos");
  revalidatePath("/admin/pedidos");
  const r = data as { number: number; total: number };
  return { ok: true, number: r.number, total: r.total };
}
