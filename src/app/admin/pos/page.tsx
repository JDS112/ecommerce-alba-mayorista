import { requireStaff } from "@/lib/auth";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { getBranches, posBranch } from "@/lib/branches";
import { Pos, type PosCustomer, type PosVariant } from "./Pos";
import { BranchPicker } from "./BranchPicker";

export const metadata: Metadata = { title: "Punto de venta" };

export default async function PosPage() {
  const { name } = await requireStaff();
  const [branch, branches] = await Promise.all([posBranch(), getBranches()]);
  const open = branches.filter((b) => b.active);
  if (!branch)
    return (
      <div className="space-y-4">
        <h1 className="text-[28px] font-bold tracking-tight">Punto de venta</h1>
        <BranchPicker branches={open} />
      </div>
    );
  const db = supabaseAdmin();
  // shortcut: loads every active variant and customer up front (1000-row cap each); switch to server search past that.
  const [{ data: variants }, { data: customers }, settings, { data: shelf }] = await Promise.all([
    db.from("variants").select("id, color, size, sku, stock, products!inner(id, name, slug, images, price_retail, price_wholesale, active)").eq("products.active", true),
    db.from("customers").select("id, name, phone").order("name"),
    getSettings(),
    // Every open branch, so a size that is out here can say where it is still on the shelf.
    db.from("branch_stock").select("branch_id, variant_id, stock").in("branch_id", [branch.id, ...open.map((b) => b.id)]).gt("stock", 0),
  ]);
  const here = new Map<string, number>();
  const others = new Map<string, { branchId: string; branch: string; stock: number }[]>();
  const branchName = new Map(open.map((b) => [b.id, b.name]));
  for (const r of shelf ?? []) {
    if (r.branch_id === branch.id) here.set(r.variant_id, r.stock);
    else others.set(r.variant_id, [...(others.get(r.variant_id) ?? []), { branchId: r.branch_id, branch: branchName.get(r.branch_id) ?? "otra sucursal", stock: r.stock }]);
  }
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
    // What this branch has, minus anything the web has reserved.
    stock: Math.min(v.stock, here.get(v.id) ?? 0),
    // Other branches' shelves, also capped by what the web has not reserved.
    elsewhere: (others.get(v.id) ?? []).map((o) => ({ ...o, stock: Math.min(v.stock, o.stock) })).filter((o) => o.stock > 0),
    priceRetail: v.products.price_retail,
    priceWholesale: v.products.price_wholesale,
  }));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-[28px] font-bold tracking-tight">Punto de venta</h1>
        <BranchPicker branches={open} current={branch} />
      </div>
      <Pos branchName={branch.name} sellerName={name} variants={list} customers={(customers ?? []) as PosCustomer[]} lowStock={settings.low_stock_threshold} wholesaleMin={settings.wholesale_min_qty} />
    </div>
  );
}
