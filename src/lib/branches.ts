import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { supabaseAdmin } from "./supabase/admin";

export type Branch = { id: string; name: string; active: boolean };

/** Cookie that ties one counter device (tablet, PC) to its branch. Set from the POS. */
export const POS_BRANCH_COOKIE = "pos-sucursal";

/** All branches, active first in their order; once per request. */
export const getBranches = cache(async (): Promise<Branch[]> => {
  const { data, error } = await supabaseAdmin().from("branches").select("id, name, active").order("active", { ascending: false }).order("sort").order("name");
  if (error) throw error;
  return data;
});

/** The branch this device sells from: its cookie if still active, or the only active branch. Null when it must be chosen. */
export async function posBranch(): Promise<Branch | null> {
  const active = (await getBranches()).filter((b) => b.active);
  const saved = (await cookies()).get(POS_BRANCH_COOKIE)?.value;
  return active.find((b) => b.id === saved) ?? (active.length === 1 ? active[0] : null);
}
