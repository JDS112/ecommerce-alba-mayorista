import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { formatDateTimeAR } from "@/lib/dates";
import { formatARS } from "@/lib/format";
import { staffNames } from "@/lib/staff";
import { Empty, PageHeader, panelBox } from "@/components/admin/ui";
import { getBranches } from "@/lib/branches";
import { NewPurchase } from "./NewPurchase";

export const metadata: Metadata = { title: "Compras" };

type Purchase = {
  id: string;
  created_at: string;
  note: string | null;
  total: number;
  user_id: string | null;
  branch_id: string | null;
  suppliers: { name: string };
  purchase_items: { product_name: string; color: string; size: string; quantity: number; unit_cost: number }[];
};

export default async function ComprasPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: suppliers }, { data: recent }, branches] = await Promise.all([
    db.from("suppliers").select("id, name").order("name"),
    db
      .from("purchases")
      .select("id, created_at, note, total, user_id, branch_id, suppliers(name), purchase_items(product_name, color, size, quantity, unit_cost)")
      .order("created_at", { ascending: false })
      .limit(30),
    getBranches(),
  ]);

  const purchases = (recent ?? []) as unknown as Purchase[];
  const people = await staffNames(
    (await db.from("admins").select("user_id, name").in("user_id", [...new Set(purchases.map((p) => p.user_id).filter((x): x is string => !!x))])).data ?? [],
  );

  return (
    <div>
      <PageHeader title="Compras" sub="Cada mercadería que entra: de quién, cuánto y a qué costo. Suma stock y actualiza el costo del producto." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <NewPurchase suppliers={suppliers ?? []} branches={branches.filter((b) => b.active)} />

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
                            {branches.length > 1 && p.branch_id && ` · ${branches.find((b) => b.id === p.branch_id)?.name ?? ""}`}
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
