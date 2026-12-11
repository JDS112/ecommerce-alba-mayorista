import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { createServerSupabase } from "@/lib/supabase/server";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Finalizar pedido" };

export default async function CheckoutPage() {
  const [user, settings] = await Promise.all([getUser(), getSettings()]);
  let prefill = { name: "", phone: "", city: "" };
  if (user) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from("customers").select("name, phone, city").eq("auth_user_id", user.id).maybeSingle();
    if (data) prefill = { name: data.name, phone: data.phone, city: data.city ?? "" };
  }
  return <CheckoutForm wholesaleMinQty={settings.wholesale_min_qty} prefill={prefill} loggedIn={!!user} />;
}
