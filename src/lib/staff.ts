import "server-only";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Name to show for each staff member: admins.name, or the start of their email when it is blank
 * (accounts that existed before 0007_staff have no name). Same fallback as the panel menu.
 */
export async function staffNames(rows: { user_id: string; name: string | null }[]): Promise<Map<string, string>> {
  const auth = supabaseAdmin().auth.admin;
  const pairs = await Promise.all(
    rows.map(async (r) => {
      if (r.name) return [r.user_id, r.name] as const;
      const { data } = await auth.getUserById(r.user_id);
      return [r.user_id, data.user?.email?.split("@")[0] || "Sin nombre"] as const;
    }),
  );
  return new Map(pairs);
}
