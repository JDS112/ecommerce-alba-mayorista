"use server";

import { z } from "zod";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { getUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderErrorMessage } from "@/lib/db-errors";

const schema = z.object({
  items: z.array(z.object({ variantId: z.uuid(), quantity: z.number() })).min(1).max(200),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().refine(isValidPhone),
  city: z.string().trim().min(2).max(80),
  deliveryMethod: z.enum(["retiro", "envio"]),
  notes: z.string().trim().max(500).optional(),
});

export type CheckoutInput = z.input<typeof schema>;

export async function placeOrderAction(input: CheckoutInput): Promise<{ ok: true; orderId: string } | { ok: false; error: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá los datos: nombre, teléfono (con código de área) y localidad." };
  const d = parsed.data;
  const user = await getUser();
  const db = supabaseAdmin();

  const { data, error } = await db.rpc("place_order", {
    p_origin: "web",
    p_items: d.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    p_customer: { name: d.name, phone: normalizePhone(d.phone), city: d.city, email: user?.email ?? null },
    p_delivery_method: d.deliveryMethod,
    p_notes: d.notes ?? null,
    p_price_type: null,
    p_payment_method: null,
    p_auth_user_id: user?.id ?? null,
  });

  if (error) {
    const { data: rows } = await db
      .from("variants")
      .select("id, color, size, products(name)")
      .in("id", d.items.map((i) => i.variantId));
    const names = Object.fromEntries(
      ((rows ?? []) as unknown as { id: string; color: string; size: string; products: { name: string } | null }[]).map((v) => [
        v.id,
        `${v.products?.name ?? "Producto"} (${v.color}, ${v.size})`,
      ]),
    );
    return { ok: false, error: orderErrorMessage(error, names) };
  }
  return { ok: true, orderId: (data as { order_id: string }).order_id };
}
