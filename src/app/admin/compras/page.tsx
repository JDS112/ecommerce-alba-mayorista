import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sortSizes } from "@/lib/catalog";
import { formatDateTimeAR } from "@/lib/dates";
import { formatARS } from "@/lib/format";
import { staffNames } from "@/lib/staff";
import { Empty, PageHeader, panelBox } from "@/components/admin/ui";
import { NewPurchase, type BuyProduct } from "./NewPurchase";

export const metadata: Metadata = { title: "Compras" };

type Purchase = {
  id: string;
  created_at: string;
  note: string | null;
  total: number;
  user_id: string | null;
  suppliers: { name: string };
  purchase_items: { product_name: string; color: string; size: string; quantity: number; unit_cost: number }[];
};

export default async function ComprasPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  // shortcut: loads every variant up front (1000-row cap), like the POS; switch to server search past that.
  const [{ data: suppliers }, { data: variants }, { data: recent }] = await Promise.all([
    db.from("suppliers").select("id, name").order("name"),
    db.from("variants").select("id, color, size, stock, products!inner(id, name, cost)"),
    db
      .from("purchases")
      .select("id, created_at, note, total, user_id, suppliers(name), purchase_items(product_name, color, size, quantity, unit_cost)")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const byProduct = new Map<string, BuyProduct>();
  for (const v of (variants ?? []) as unknown as { id: string; color: string; size: string; stock: number; products: { id: string; name: string; cost: number | null } }[]) {
    const p = byProduct.get(v.products.id) ?? { id: v.products.id, name: v.products.name, cost: v.products.cost, variants: [] };
    p.variants.push({ id: v.id, color: v.color, size: v.size, stock: v.stock });
    byProduct.set(p.id, p);
  }
  const products = [...byProduct.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const p of products) p.variants.sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size));

  const purchases = (recent ?? []) as unknown as Purchase[];
  const people = await staffNames(
    (await db.from("admins").select("user_id, name").in("user_id", [...new Set(purchases.map((p) => p.user_id).filter((x): x is string => !!x))])).data ?? [],
  );

  return (
    <div>
      <PageHeader title="Compras" sub="Cada mercadería que entra: de quién, cuánto y a qué costo. Suma stock y actualiza el costo del producto." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <NewPurchase suppliers={suppliers ?? []} products={products} />

        <section className={panelBox} aria-labelledby="ultimas">
          <h2 id="ultimas" className="mb-3 font-semibold">Últimas compras</h2>
          {purchases.length === 0 ? (
            <Empty>Todavía no cargaste compras.</Empty>
          ) : (
            <ul className="divide-y divide-linea text-sm">
              {purchases.map((p) => {
                const units = p.purchase_items.reduce((n, i) => n + i.quantity, 0);
                return (
                  <li key={p.id}>
                    <details className="group py-3">
                      <summary className="flex cursor-pointer list-none items-baseline gap-3">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{p.suppliers.name}</span>
                          <span className="block text-xs text-tinta-2">
                            {formatDateTimeAR(p.created_at)}
                            {people.get(p.user_id ?? "") && ` · ${people.get(p.user_id!)}`}
                          </span>
                        </span>
                        <span className="text-right tabular-nums">
                          <span className="block font-semibold">{formatARS(p.total)}</span>
                          <span className="block text-xs text-tinta-2">{units} {units === 1 ? "prenda" : "prendas"}</span>
                        </span>
                      </summary>
                      <ul className="mt-2 space-y-1 rounded-md bg-niebla p-3 text-xs">
                        {p.purchase_items.map((i, n) => (
                          <li key={n} className="flex gap-2">
                            <span className="min-w-0 flex-1 truncate">
                              {i.product_name} · {i.color} · {i.size}
                            </span>
                            <span className="tabular-nums text-tinta-2">
                              {i.quantity} × {formatARS(i.unit_cost)}
                            </span>
                          </li>
                        ))}
                        {p.note && <li className="pt-1 text-tinta-2">{p.note}</li>}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
