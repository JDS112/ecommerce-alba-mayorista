import "server-only";
import { createServerSupabase } from "./supabase/server";

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  price_retail: number;
  price_wholesale: number;
  images: string[];
  variants: { stock: number }[];
};

export type Variant = { id: string; color: string; size: string; stock: number };

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

export function sortSizes(a: string, b: string) {
  const ia = SIZE_ORDER.indexOf(a.toUpperCase());
  const ib = SIZE_ORDER.indexOf(b.toUpperCase());
  if (ia >= 0 && ib >= 0) return ia - ib;
  return a.localeCompare(b, "es", { numeric: true });
}

const SUMMARY = "id, name, slug, price_retail, price_wholesale, images, variants(stock)";

export async function listProducts(opts: { category?: string; q?: string; featured?: boolean } = {}) {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("products")
    .select(opts.category ? `${SUMMARY}, categories!inner(slug)` : SUMMARY)
    .order("created_at", { ascending: false });
  if (opts.category) query = query.eq("categories.slug", opts.category);
  if (opts.featured) query = query.eq("featured", true);
  const q = opts.q?.replace(/[%_,()]/g, " ").trim();
  if (q) query = query.ilike("name", `%${q}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data as unknown as ProductSummary[];
}

export async function listCategories() {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("categories").select("id, name, slug").order("sort");
  if (error) throw error;
  return data;
}

export async function getProduct(slug: string) {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, description, price_retail, price_wholesale, images, categories(name, slug), variants(id, color, size, stock)")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data as
    | (Omit<ProductSummary, "variants"> & {
        description: string;
        categories: { name: string; slug: string } | null;
        variants: Variant[];
      })
    | null;
}
