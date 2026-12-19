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
  revalidatePath("/admin/clientes", "layout");
  revalidatePath("/cuenta");
}

const statusSchema = z.object({ orderId: z.uuid(), status: z.enum(["nuevo", "confirmado", "pagado", "enviado", "entregado"]) });

export async function setOrderStatusAction(_: OrderState, form: FormData): Promise<OrderState> {
  await requireStaff();
  const d = statusSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Estado inválido." };
  if (d.data.status === "enviado" || d.data.status === "entregado") {
    // Shipping a web order needs to know which shelf each line left from.
    const { count } = await supabaseAdmin().from("order_items").select("id", { count: "exact", head: true }).eq("order_id", d.data.orderId).is("branch_id", null).not("variant_id", "is", null);
    if (count) return { error: "Antes de enviarlo o entregarlo, elegí de qué sucursal sale cada prenda (arriba, en Prendas)." };
  }
  // neq guard makes it atomic: a cancelled order can't be reopened (its stock was already returned).
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .update({ status: d.data.status })
    .eq("id", d.data.orderId)
    .neq("status", "cancelado")
    .select("id");
  if (error) return { error: error.message.includes("PEDIDO_IMPAGO") ? "Primero cobrá el total del pedido (en Pagos): sin cobrar no se puede marcar pagado, enviado ni entregado." : "No se pudo cambiar el estado." };
  if (!data.length) return { error: "Un pedido cancelado no se puede reabrir." };
  refresh(d.data.orderId);
  return { message: "Estado actualizado." };
}

export async function cancelOrderAction(orderId: string): Promise<OrderState> {
  await requireAdmin();
  const { error } = await supabaseAdmin().rpc("cancel_order", { p_order_id: z.uuid().parse(orderId) });
  if (error) return { error: error.message.startsWith("PEDIDO_CANCELADO") ? "El pedido ya estaba cancelado." : "No se pudo cancelar." };
  refresh(orderId);
  return { message: "Pedido cancelado. El stock volvió y, si estaba cobrado, el cobro quedó anulado." };
}

const shippingSchema = z.object({ orderId: z.uuid(), shippingCost: z.coerce.number().int().min(0).max(10_000_000) });

export async function setShippingCostAction(_: OrderState, form: FormData): Promise<OrderState> {
  await requireStaff();
  const d = shippingSchema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Monto inválido." };
  const { error } = await supabaseAdmin().from("orders").update({ shipping_cost: d.data.shippingCost }).eq("id", d.data.orderId);
  if (error) return { error: error.message.includes("PEDIDO_IMPAGO") ? "El pedido ya está cobrado: el envío se define antes de cobrar." : "No se pudo guardar." };
  refresh(d.data.orderId);
  return { message: "Envío guardado." };
}

const assignSchema = z.object({
  orderId: z.uuid(),
  assign: z.array(z.object({ item_id: z.uuid(), branch_id: z.uuid() })).min(1).max(200),
});

/** Picks the branch each web line comes out of; takes the units off that branch's shelf. */
export async function assignOrderBranchesAction(input: z.input<typeof assignSchema>): Promise<OrderState> {
  const { user } = await requireStaff();
  const d = assignSchema.safeParse(input);
  if (!d.success) return { error: "Elegí una sucursal para cada prenda." };
  const { error } = await supabaseAdmin().rpc("assign_order_items", { p_order_id: d.data.orderId, p_assign: d.data.assign, p_user_id: user.id });
  if (error) {
    if (error.message.includes("STOCK_SUCURSAL")) return { error: "En alguna de las sucursales elegidas ya no alcanza. Recargá para ver el stock actual." };
    if (error.message.includes("PEDIDO_CANCELADO")) return { error: "El pedido está cancelado." };
    if (error.message.includes("SUCURSAL_INVALIDA")) return { error: "Alguna sucursal elegida está cerrada." };
    return { error: "No se pudo asignar. Probá de nuevo." };
  }
  refresh(d.data.orderId);
  revalidatePath("/admin/stock");
  return { message: "Sucursales asignadas. Ya se descontó de cada una." };
}
