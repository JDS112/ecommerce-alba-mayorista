import "server-only";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { isValidPhone, normalizePhone } from "./phone";
import { supabaseAdmin } from "./supabase/admin";

/** Name, WhatsApp and city as the store asks for them (registro, Mi cuenta). */
export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().refine(isValidPhone),
  city: z.string().trim().min(2).max(80),
});

/**
 * Creates the customer row for a confirmed account from what was typed at /registro (kept in user_metadata
 * until then). Never overwrites a row that exists. Users without those details (staff invites) are skipped.
 * Returns false only when the insert itself failed.
 */
export async function ensureCustomer(user: User): Promise<boolean> {
  const p = profileSchema.safeParse(user.user_metadata ?? {});
  if (!p.success) return true;
  const { error } = await supabaseAdmin()
    .from("customers")
    .upsert(
      { auth_user_id: user.id, name: p.data.name, phone: normalizePhone(p.data.phone), city: p.data.city, email: user.email ?? null },
      { onConflict: "auth_user_id", ignoreDuplicates: true },
    );
  return !error;
}
