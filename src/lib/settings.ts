import "server-only";
import { createServerSupabase } from "./supabase/server";

export type Settings = { wholesale_min_qty: number; whatsapp_number: string; store_name: string; low_stock_threshold: number };

export async function getSettings(): Promise<Settings> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("settings").select("wholesale_min_qty, whatsapp_number, store_name, low_stock_threshold").single();
  if (error) throw error;
  return data;
}
