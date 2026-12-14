import { requireStaff } from "@/lib/auth";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { Pos, type PosCustomer, type PosVariant } from "./Pos";

export const metadata: Metadata = { title: "Punto de venta" };

export default async function PosPage() {
  await requireStaff();
  const db = supabaseAdmin();
  // shortcut: loads every active variant and customer up front (1000-row cap each); switch to server search past that.
  const [{ data: variants }, { data: customers }, settings] = await Promise.all([
    db.from("variants").select("id, color, size, sku, stock, products!inner(id, name, slug, images, price_retail, price_wholesale, active)").eq("products.active", true),
    db.from("customers").select("id, name, phone").order("name"),
    getSettings(),
  ]);
  const list: PosVariant[] = ((variants ?? []) as unknown as {
    id: string;
    color: string;
    size: string;
    sku: string | null;
    stock: number;
    products: { id: string; name: string; slug: string; images: string[]; price_retail: number; price_wholesale: number };
  }[]).map((v) => ({
    variantId: v.id,
    productId: v.products.id,
    productName: v.products.name,
    slug: v.products.slug,
    image: v.products.images[0] ?? null,
    color: v.color,
    size: v.size,
    sku: v.sku,
    stock: v.stock,
    priceRetail: v.products.price_retail,
    priceWholesale: v.products.price_wholesale,
  }));
  return (
    <div className="space-y-4">
      <h1 className="text-[28px] font-bold tracking-tight">Punto de venta</h1>
      <Pos variants={list} customers={(customers ?? []) as PosCustomer[]} lowStock={settings.low_stock_threshold} />
    </div>
  );
}
