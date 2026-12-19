import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Star } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { formatARS } from "@/lib/format";
import { filterProducts, parseFilters, totalStock, type ListProduct } from "@/lib/product-filters";
import { Empty, PageHeader, Pagination, PRODUCT_TABS, primaryButton, SectionTabs } from "@/components/admin/ui";
import { lastPage, pageParam, pageSlice } from "@/lib/paging";
import { FilterBar } from "./FilterBar";
import { RowActions } from "./RowActions";

export const metadata: Metadata = { title: "Productos" };

type Row = ListProduct & { slug: string; images: string[]; categories: { name: string } | null };

export default async function ProductosPage({ searchParams }: PageProps<"/admin/productos">) {
  await requireAdmin();
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const db = supabaseAdmin();
  const settings = await getSettings();
  const [{ data }, { data: categories }] = await Promise.all([
    // shortcut: loads every product (Supabase caps at 1000) and filters in memory; move to SQL past ~1000 products.
    db.from("products").select("id, name, slug, active, featured, price_retail, price_wholesale, created_at, category_id, images, categories(name), variants(stock, sku, color)"),
    // "*" so the page keeps working before migration 0005 adds categories.image.
    db.from("categories").select("*").order("sort"),
  ]);
  const all = (data ?? []) as unknown as Row[];
  const rows = filterProducts(all, filters, settings.low_stock_threshold);
  const page = Math.min(pageParam(sp.p), lastPage(rows.length));
  const low = (p: Row) => p.variants.filter((v) => v.stock <= settings.low_stock_threshold).length;
  // Chip counts respect the other filters, so each number says what that chip would show.
  const countWith = (patch: Partial<typeof filters>) => filterProducts(all, { ...filters, ...patch }, settings.low_stock_threshold).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productos"
        sub={`${all.length} ${all.length === 1 ? "producto" : "productos"} en el catálogo`}
        action={
          <Link href="/admin/productos/nuevo" className={primaryButton}>
            <Plus size={16} aria-hidden /> Nuevo producto
          </Link>
        }
      />
      <SectionTabs tabs={PRODUCT_TABS} current="/admin/productos" />

      <FilterBar
        filters={filters}
        shown={rows.length}
        total={all.length}
        categories={categories ?? []}
        estados={[
          { value: "todos", label: "Todos", count: countWith({ estado: "todos" }) },
          { value: "visibles", label: "Visibles", count: countWith({ estado: "visibles" }) },
          { value: "ocultos", label: "Ocultos", count: countWith({ estado: "ocultos" }) },
          { value: "destacados", label: "Destacados", count: countWith({ estado: "destacados" }) },
        ]}
        stocks={[
          { value: "todos", label: "Todo el stock", count: countWith({ stock: "todos" }) },
          { value: "con", label: "Con stock", count: countWith({ stock: "con" }) },
          { value: "poco", label: "Poco stock", count: countWith({ stock: "poco" }), alert: true },
          { value: "agotados", label: "Agotados", count: countWith({ stock: "agotados" }), danger: true },
        ]}
      />

      <div className="overflow-x-auto rounded-2xl bg-white">
        <table className="w-full min-w-[920px] text-left text-sm">
          <caption className="sr-only">Productos</caption>
          <thead className="border-b border-linea text-xs text-tinta-2">
            <tr>
              <th scope="col" className="py-3 pl-5 pr-3 font-medium">Producto</th>
              <th scope="col" className="px-3 py-3 font-medium">Categoría</th>
              <th scope="col" className="px-3 py-3 text-right font-medium">Minorista</th>
              <th scope="col" className="px-3 py-3 text-right font-medium">Mayorista</th>
              <th scope="col" className="px-3 py-3 text-right font-medium">Stock</th>
              <th scope="col" className="py-3 pl-3 pr-4 text-right font-medium">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linea">
            {pageSlice(rows, page).map((p) => {
              const total = totalStock(p);
              const lowCount = low(p);
              return (
                <tr key={p.id} className="group transition-colors hover:bg-niebla/60">
                  <td className="py-2.5 pl-5 pr-3">
                    <Link href={`/admin/productos/${p.id}`} className="flex items-center gap-3">
                      <span className={`relative h-14 w-11 shrink-0 overflow-hidden rounded-md bg-niebla ${p.active ? "" : "grayscale"}`}>
                        {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="44px" className="object-cover" />}
                      </span>
                      <span className="min-w-0">
                        <span className={`flex items-center gap-1.5 font-semibold group-hover:underline ${p.active ? "" : "text-apagado"}`}>
                          {p.name}
                          {p.featured && <Star size={13} aria-label="Destacado" className="shrink-0 fill-hoja text-hoja" />}
                        </span>
                        <span className="block text-xs text-tinta-2">
                          {p.active ? "" : "Oculto · "}
                          {p.variants.length} {p.variants.length === 1 ? "variante" : "variantes"}
                          {p.variants.length > 0 && ` · ${[...new Set(p.variants.map((v) => v.color))].length} colores`}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-tinta-2">{p.categories?.name ?? "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatARS(p.price_retail)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatARS(p.price_wholesale)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {total === 0 ? (
                      <span className="font-bold text-error">Agotado</span>
                    ) : (
                      <>
                        <span className="font-semibold">{total}</span>
                        {lowCount > 0 && (
                          <span className="block text-xs text-flor-texto">
                            {lowCount} {lowCount === 1 ? "talle con poco" : "talles con poco"}
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 pr-4">
                    <RowActions id={p.id} slug={p.slug} name={p.name} active={p.active} featured={p.featured} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {all.length === 0 ? (
          <Empty>
            Todavía no hay productos. <Link href="/admin/productos/nuevo" className="underline">Cargá el primero</Link>.
          </Empty>
        ) : (
          rows.length === 0 && <Empty>Ningún producto coincide con la búsqueda y los filtros.</Empty>
        )}
      </div>
      <Pagination path="/admin/productos" params={sp} page={page} total={rows.length} />
    </div>
  );
}
