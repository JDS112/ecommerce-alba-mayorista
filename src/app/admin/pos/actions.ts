"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getBranches, posBranch, POS_BRANCH_COOKIE } from "@/lib/branches";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderErrorMessage } from "@/lib/db-errors";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import type { PosCustomer } from "./Pos";

const schema = z.object({
  items: z.array(z.object({ variantId: z.uuid(), quantity: z.number() })).min(1).max(200),
  priceType: z.enum(["minorista", "mayorista"]),
  paymentMethod: z.enum(["efectivo", "transferencia"]),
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
  const branch = await posBranch();
  if (!branch) return { ok: false, error: "Elegí en qué sucursal está este mostrador." };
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
    p_branch_id: branch.id,
  });
  if (error) return { ok: false, error: orderErrorMessage(error, {}).replace("una de las prendas", "una prenda del ticket") };
  revalidatePath("/admin");
  revalidatePath("/admin/pos");
  revalidatePath("/admin/pedidos");
  const r = data as { number: number; total: number };
  return { ok: true, number: r.number, total: r.total };
}

const customerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30),
  city: z.string().trim().max(80),
});

/** New customer from the counter. A phone that is already saved returns that customer instead of a duplicate. */
export async function createCustomerAction(
  input: z.input<typeof customerSchema>,
): Promise<{ ok: true; customer: PosCustomer; existed: boolean } | { ok: false; error: string; field?: "name" | "phone" }> {
  await requireStaff();
  const d = customerSchema.safeParse(input);
  if (!d.success) return { ok: false, error: "Escribí el nombre (2 letras o más).", field: "name" };
  if (!isValidPhone(d.data.phone)) return { ok: false, error: "El teléfono no parece válido. Probá con característica y número, ej. 11 2345 6789.", field: "phone" };
  const phone = normalizePhone(d.data.phone);
  const db = supabaseAdmin();
  const { data: found } = await db.from("customers").select("id, name, phone").eq("phone", phone).limit(1).maybeSingle();
  if (found) return { ok: true, customer: found, existed: true };
  const { data, error } = await db.from("customers").insert({ name: d.data.name, phone, city: d.data.city || null }).select("id, name, phone").single();
  if (error) return { ok: false, error: "No se pudo guardar el cliente. Probá de nuevo." };
  revalidatePath("/admin/clientes");
  revalidatePath("/admin/pos");
  return { ok: true, customer: data, existed: false };
}

/** Ties this device to a branch: every sale from it is recorded there and takes from its stock. */
export async function setPosBranchAction(branchId: string): Promise<{ error?: string }> {
  await requireStaff();
  const branch = (await getBranches()).find((b) => b.id === branchId && b.active);
  if (!branch) return { error: "Esa sucursal ya no está abierta." };
  (await cookies()).set(POS_BRANCH_COOKIE, branch.id, { httpOnly: true, sameSite: "lax", path: "/admin", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/admin/pos");
  return {};
}
