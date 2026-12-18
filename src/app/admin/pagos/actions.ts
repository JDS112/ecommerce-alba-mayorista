"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PAYMENT_METHODS } from "@/lib/ledger";

export type PaymentState = { error?: string; message?: string } | undefined;

const schema = z.object({
  orderId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  method: z.enum(PAYMENT_METHODS.map(([k]) => k) as [string, ...string[]]),
  note: z.string().trim().max(200).default(""),
});

const ERRORS: Record<string, string> = {
  PEDIDO_CANCELADO: "El pedido está cancelado: no se le pueden cargar pagos.",
  PEDIDO_INEXISTENTE: "Ese pedido ya no existe.",
  CLIENTE_INEXISTENTE: "Ese cliente ya no existe.",
  USUARIO_INVALIDO: "Tu usuario no está activo.",
};

function refresh() {
  revalidatePath("/admin/pedidos", "layout");
  revalidatePath("/admin/clientes", "layout");
  revalidatePath("/admin");
}

/** A payment for one order (orderId) or on account for a customer (customerId). */
export async function registerPaymentAction(_: PaymentState, form: FormData): Promise<PaymentState> {
  const { user } = await requireStaff();
  const d = schema.safeParse(Object.fromEntries([...form].filter(([, v]) => v !== "")));
  if (!d.success || (!d.data.orderId && !d.data.customerId)) return { error: "Revisá el monto (entero, mayor a 0) y el medio de pago." };
  const { orderId, customerId, amount, method, note } = d.data;
  const { error } = await supabaseAdmin().rpc("register_payment", {
    p_order_id: orderId ?? null,
    p_customer_id: orderId ? null : customerId,
    p_amount: amount,
    p_method: method,
    p_note: note,
    p_user_id: user.id,
  });
  if (error) return { error: ERRORS[Object.keys(ERRORS).find((k) => error.message.includes(k)) ?? ""] ?? "No se pudo registrar el pago." };
  refresh();
  return { message: "Pago registrado." };
}

/** For a payment loaded by mistake. Does not reopen the order's status. */
export async function deletePaymentAction(paymentId: string): Promise<PaymentState> {
  await requireAdmin();
  const { error } = await supabaseAdmin().from("payments").delete().eq("id", z.uuid().parse(paymentId));
  if (error) return { error: "No se pudo borrar el pago." };
  refresh();
  return { message: "Pago borrado." };
}
