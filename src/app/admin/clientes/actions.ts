"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CustomerState = { error?: string; message?: string } | undefined;

const schema = z.object({ id: z.uuid(), type: z.enum(["minorista", "mayorista"]), notes: z.string().trim().max(1000) });

export async function updateCustomerAction(_: CustomerState, form: FormData): Promise<CustomerState> {
  await requireAdmin();
  const d = schema.safeParse(Object.fromEntries(form));
  if (!d.success) return { error: "Datos inválidos." };
  const { error } = await supabaseAdmin().from("customers").update({ type: d.data.type, notes: d.data.notes || null }).eq("id", d.data.id);
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/admin/clientes");
  revalidatePath(`/admin/clientes/${d.data.id}`);
  return { message: "Cliente guardado." };
}

const MERGE_ERRORS: Record<string, string> = {
  AMBOS_CON_CUENTA: "Los dos tienen cuenta en la tienda: no se pueden unir.",
  CLIENTE_INEXISTENTE: "Uno de los dos clientes ya no existe. Recargá la página.",
  MISMO_CLIENTE: "Es el mismo cliente.",
  USUARIO_INVALIDO: "Solo la dueña puede unir clientes.",
};

/** Moves orders and payments of `fromId` into `intoId` and deletes `fromId` (merge_customers, 0015). */
export async function mergeCustomersAction(fromId: string, intoId: string): Promise<CustomerState> {
  const user = await requireAdmin();
  const ids = z.tuple([z.uuid(), z.uuid()]).safeParse([fromId, intoId]);
  if (!ids.success) return { error: "Datos inválidos." };
  const { error } = await supabaseAdmin().rpc("merge_customers", { p_from: ids.data[0], p_into: ids.data[1], p_user_id: user.id });
  if (error) return { error: MERGE_ERRORS[Object.keys(MERGE_ERRORS).find((k) => error.message.includes(k)) ?? ""] ?? "No se pudieron unir." };
  revalidatePath("/admin/clientes", "layout");
  revalidatePath("/admin/pedidos", "layout");
  return { message: "Clientes unidos." };
}
