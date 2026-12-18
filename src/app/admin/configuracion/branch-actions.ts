"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type BranchState = { error?: string; message?: string } | undefined;

const name = z.string().trim().min(2).max(40);

function refresh() {
  revalidatePath("/admin", "layout");
}

export async function createBranchAction(_: BranchState, form: FormData): Promise<BranchState> {
  await requireAdmin();
  const d = name.safeParse(form.get("name"));
  if (!d.success) return { error: "El nombre va de 2 a 40 letras." };
  const { error } = await supabaseAdmin().from("branches").insert({ name: d.data });
  if (error) return { error: error.code === "23505" ? "Ya hay una sucursal con ese nombre." : "No se pudo crear la sucursal." };
  refresh();
  return { message: `Sucursal "${d.data}" creada.` };
}

export async function renameBranchAction(id: string, newName: string): Promise<BranchState> {
  await requireAdmin();
  const d = name.safeParse(newName);
  if (!z.uuid().safeParse(id).success || !d.success) return { error: "El nombre va de 2 a 40 letras." };
  const { error } = await supabaseAdmin().from("branches").update({ name: d.data }).eq("id", id);
  if (error) return { error: error.code === "23505" ? "Ya hay una sucursal con ese nombre." : "No se pudo renombrar." };
  refresh();
  return { message: "Nombre guardado." };
}

/** A branch with stock can't be closed: move or adjust its units first, so nothing on a shelf disappears from the books. */
export async function setBranchActiveAction(id: string, active: boolean): Promise<BranchState> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Sucursal inválida." };
  const db = supabaseAdmin();
  if (!active) {
    const { data } = await db.from("branch_stock").select("stock").eq("branch_id", id).gt("stock", 0);
    const units = (data ?? []).reduce((n, r) => n + r.stock, 0);
    if (units) return { error: `Todavía tiene ${units} ${units === 1 ? "prenda" : "prendas"}. Pasalas a otra sucursal desde Stock antes de cerrarla.` };
    const { count } = await db.from("branches").select("id", { count: "exact", head: true }).eq("active", true);
    if ((count ?? 0) <= 1) return { error: "Tiene que quedar al menos una sucursal abierta." };
  }
  const { error } = await db.from("branches").update({ active }).eq("id", id);
  if (error) return { error: "No se pudo guardar." };
  refresh();
  return { message: active ? "Sucursal reabierta." : "Sucursal cerrada. Su historial queda guardado." };
}
