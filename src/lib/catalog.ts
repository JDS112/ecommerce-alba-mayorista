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

export { sortSizes } from "./sizes";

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
  // "*" so the store keeps working before migration 0005 adds categories.image.
  const { data, error } = await supabase.from("categories").select("*").order("sort");
  if (error) throw error;
  return data as { id: string; name: string; slug: string; sort: number; image?: string | null }[];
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

/** True for photos uploaded through the admin (Supabase Storage), false for seed placeholders. */
export const isUploadedPhoto = (src: string | undefined) => !!src && src.includes("/storage/v1/object/public/");

/** One photo per category slug for the home page's category cards: the newest uploaded photo, else the newest of any kind. */
export async function listCategoryCovers() {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("products").select("images, categories!inner(slug)").order("created_at", { ascending: false });
  if (error) throw error;
  const covers: Record<string, string> = {};
  for (const p of data as unknown as { images: string[]; categories: { slug: string } }[]) {
    const src = p.images[0];
    const slug = p.categories.slug;
    if (src && (!covers[slug] || (isUploadedPhoto(src) && !isUploadedPhoto(covers[slug])))) covers[slug] = src;
  }
  return covers;
}
