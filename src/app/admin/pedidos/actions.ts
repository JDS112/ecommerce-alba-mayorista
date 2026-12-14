"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type OrderState = { error?: string; message?: string } | undefined;

function refresh(orderId: string) {
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin");
  revalidatePath("/cuenta");
}

const statusSchema = z.object({ orderId: z.uuid(), status: z.enum(["nuevo", "confirmado", "pagado", "enviado", "entregado"]) });

export async function setOrderStatusAction(_: OrderState, form: FormData): Promise<OrderState> {
  await requireStaff();
  const d = statusSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Estado inválido." };
  // neq guard makes it atomic: a cancelled order can't be reopened (its stock was already returned).
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .update({ status: d.data.status })
    .eq("id", d.data.orderId)
    .neq("status", "cancelado")
    .select("id");
  if (error) return { error: "No se pudo cambiar el estado." };
  if (!data.length) return { error: "Un pedido cancelado no se puede reabrir." };
  refresh(d.data.orderId);
  return { message: "Estado actualizado." };
}

export async function cancelOrderAction(orderId: string): Promise<OrderState> {
  await requireAdmin();
  const { error } = await supabaseAdmin().rpc("cancel_order", { p_order_id: z.uuid().parse(orderId) });
  if (error) return { error: error.message.startsWith("PEDIDO_CANCELADO") ? "El pedido ya estaba cancelado." : "No se pudo cancelar." };
  refresh(orderId);
  return { message: "Pedido cancelado. El stock volvió." };
}

const shippingSchema = z.object({ orderId: z.uuid(), shippingCost: z.coerce.number().int().min(0).max(10_000_000) });

export async function setShippingCostAction(_: OrderState, form: FormData): Promise<OrderState> {
  await requireStaff();
  const d = shippingSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Monto inválido." };
  const { error } = await supabaseAdmin().from("orders").update({ shipping_cost: d.data.shippingCost }).eq("id", d.data.orderId);
  if (error) return { error: "No se pudo guardar." };
  refresh(d.data.orderId);
  return { message: "Envío guardado." };
}
