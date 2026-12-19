"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PAYMENT_METHODS } from "@/lib/ledger";

export type PaymentState = { error?: string; message?: string } | undefined;

const schema = z.object({
  orderId: z.uuid(),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  method: z.enum(PAYMENT_METHODS.map(([k]) => k) as [string, ...string[]]),
  note: z.string().trim().max(200).default(""),
});

const ERRORS: Record<string, string> = {
  PEDIDO_CANCELADO: "El pedido está cancelado: no se le pueden cargar pagos.",
  PEDIDO_INEXISTENTE: "Ese pedido ya no existe.",
  PEDIDO_PAGADO: "Ese pedido ya está cobrado completo.",
  MONTO_INCOMPLETO: "El total del pedido cambió. Recargá la página y cobrá el total nuevo.",
  PEDIDO_REQUERIDO: "Los pagos van siempre con un pedido.",
  PAGO_DE_PEDIDO_ENTREGADO: "El pedido ya salió o se entregó: no se le puede borrar el pago. Si hubo un error, cancelá el pedido.",
  USUARIO_INVALIDO: "Tu usuario no está activo.",
};

function refresh() {
  revalidatePath("/admin/pedidos", "layout");
  revalidatePath("/admin/clientes", "layout");
  revalidatePath("/admin");
}

/** Charges what an order still owes, all of it in one payment: nobody is left owing (0018_no_debt.sql). */
export async function registerPaymentAction(_: PaymentState, form: FormData): Promise<PaymentState> {
  const { user } = await requireStaff();
  const d = schema.safeParse(Object.fromEntries([...form].filter(([, v]) => v !== "")));
  if (!d.success) return { error: "Elegí el medio de pago." };
  const { orderId, amount, method, note } = d.data;
  const { error } = await supabaseAdmin().rpc("register_payment", {
    p_order_id: orderId,
    p_customer_id: null,
    p_amount: amount,
    p_method: method,
    p_note: note,
    p_user_id: user.id,
  });
  if (error) return { error: ERRORS[Object.keys(ERRORS).find((k) => error.message.includes(k)) ?? ""] ?? "No se pudo registrar el pago." };
  refresh();
  return { message: "Cobrado. El pedido quedó pagado." };
}

/** For a payment loaded by mistake: a paid order goes back to Confirmado; one already sent or delivered can't lose its payment. */
export async function deletePaymentAction(paymentId: string): Promise<PaymentState> {
  await requireAdmin();
  const { error } = await supabaseAdmin().from("payments").delete().eq("id", z.uuid().parse(paymentId));
  if (error) return { error: error.message.includes("PAGO_DE_PEDIDO_ENTREGADO") ? ERRORS.PAGO_DE_PEDIDO_ENTREGADO : "No se pudo borrar el pago." };
  refresh();
  return { message: "Pago borrado." };
}
