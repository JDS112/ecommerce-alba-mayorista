import { requireAdmin } from "@/lib/auth";
import { Star } from "lucide-react";
import Link from "next/link";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { formatARS } from "@/lib/format";
import { primaryButton } from "@/components/admin/ui";
import { CategoryForm } from "./CategoryForm";
import { deleteCategoryAction } from "./actions";

export const metadata: Metadata = { title: "Productos" };

type Row = {
  id: string;
  name: string;
  active: boolean;
  featured: boolean;
  price_retail: number;
  price_wholesale: number;
  categories: { name: string } | null;
  variants: { stock: number }[];
};

export default async function ProductosPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: products }, { data: categories }] = await Promise.all([
    db.from("products").select("id, name, active, featured, price_retail, price_wholesale, categories(name), variants(stock)").order("name"),
    db.from("categories").select("id, name, sort").order("sort"),
  ]);
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold tracking-tight">Productos</h1>
        <Link href="/admin/productos/nuevo" className={primaryButton}>
          Nuevo producto
        </Link>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-linea text-tinta-2">
            <tr>
              <th className="p-3">Producto</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Minorista</th>
              <th className="p-3">Mayorista</th>
              <th className="p-3">Variantes</th>
              <th className="p-3">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {(products as unknown as Row[] | null)?.map((p) => (
              <tr key={p.id} className={p.active ? "" : "text-apagado"}>
                <td className="p-3">
                  <Link href={`/admin/productos/${p.id}`} className="font-medium underline-offset-2 hover:underline">
                    {p.name}
                  </Link>
                  {!p.active && <span className="ml-2 text-xs">(oculto)</span>}
                  {p.featured && <Star size={13} aria-label="Destacado" className="ml-2 inline fill-ocaso text-ocaso" />}
                </td>
                <td className="p-3">{p.categories?.name ?? "—"}</td>
                <td className="p-3">{formatARS(p.price_retail)}</td>
                <td className="p-3">{formatARS(p.price_wholesale)}</td>
                <td className="p-3">{p.variants.length}</td>
                <td className="p-3">{p.variants.reduce((n, v) => n + v.stock, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!products?.length && <p className="p-6 text-center text-tinta-2">Todavía no hay productos.</p>}
      </div>
      <section className="max-w-md space-y-3 rounded-2xl bg-white p-5">
        <h2 className="font-semibold">Categorías</h2>
        <ul className="divide-y divide-linea text-sm">
          {categories?.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2">
              <span>{c.name}</span>
              <form action={deleteCategoryAction.bind(null, c.id)}>
                <button className="text-xs text-error underline">Borrar</button>
              </form>
            </li>
          ))}
        </ul>
        <CategoryForm />
      </section>
    </div>
  );
}
