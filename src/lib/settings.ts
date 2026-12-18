import "server-only";
import { cache } from "react";
import { createServerSupabase } from "./supabase/server";

export type Settings = {
  wholesale_min_qty: number;
  whatsapp_number: string;
  store_name: string;
  low_stock_threshold: number;
  /** Opening hours as "HH:MM" (Postgres sends "HH:MM:SS"). */
  weekday_open: string;
  weekday_close: string;
  saturday_open: string;
  saturday_close: string;
  sundays: boolean;
  sunday_open: string;
  sunday_close: string;
};

const HOURS = ["weekday_open", "weekday_close", "saturday_open", "saturday_close", "sunday_open", "sunday_close"] as const;

/** Once per request: the admin layout and the page both ask. */
export const getSettings = cache(async (): Promise<Settings> => {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("settings")
    .select("wholesale_min_qty, whatsapp_number, store_name, low_stock_threshold, weekday_open, weekday_close, saturday_open, saturday_close, sundays, sunday_open, sunday_close")
    .single();
  if (error) throw error;
  for (const k of HOURS) data[k] = String(data[k]).slice(0, 5);
  return data;
});
