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
