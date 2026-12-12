"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

/** Panel sign-out lands on the login screen, unlike the store's, which goes home. */
export async function adminSignOutAction() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/ingresar");
}
