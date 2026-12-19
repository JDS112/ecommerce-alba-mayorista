import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { storagePathOf } from "@/lib/product-editor";
import { Empty, PageHeader, PRODUCT_TABS, SectionTabs } from "@/components/admin/ui";
import { CategoryForm } from "../CategoryForm";
import { CategoryImage } from "../CategoryImage";
import { deleteCategoryAction } from "../actions";

export const metadata: Metadata = { title: "Categorías" };

export default async function CategoriasPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: products }, { data: categories }] = await Promise.all([
    db.from("products").select("category_id, created_at, images"),
    // "*" so the page keeps working before migration 0005 adds categories.image.
    db.from("categories").select("*").order("sort"),
  ]);
  const all = (products ?? []) as { category_id: string | null; created_at: string; images: string[] }[];
  const list = (categories ?? []) as { id: string; name: string; image?: string | null }[];

  return (
    <div className="space-y-6">
      <PageHeader title="Productos" sub="Tocá la foto de una categoría para cambiar la que se ve en la portada de la tienda." />
      <SectionTabs tabs={PRODUCT_TABS} current="/admin/productos/categorias" />

      <section className="max-w-2xl space-y-4 rounded-2xl bg-white p-5 md:p-6" aria-label="Categorías">
        {list.length === 0 ? (
          <Empty>Todavía no hay categorías. Creá la primera abajo.</Empty>
        ) : (
          <ul className="divide-y divide-linea text-sm">
            {list.map((c) => {
              // Only photos uploaded to Storage can be picked; seed placeholders cannot.
              const photos = all
                .filter((p) => p.category_id === c.id)
                .sort((a, b) => b.created_at.localeCompare(a.created_at))
                .flatMap((p) => p.images.filter((u) => storagePathOf(u)));
              const count = all.filter((p) => p.category_id === c.id).length;
              return (
                <li key={c.id} className="flex items-start justify-between gap-4 py-3">
                  <CategoryImage id={c.id} name={c.name} image={c.image ?? null} auto={photos[0] ?? null} photos={[...new Set(photos)].slice(0, 10)} />
                  <div className="flex shrink-0 items-center gap-4 pt-1">
                    <span className="text-tinta-2 tabular-nums">
                      {count} {count === 1 ? "producto" : "productos"}
                    </span>
                    <form action={deleteCategoryAction.bind(null, c.id)}>
                      <button className="text-xs text-error underline">Borrar</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="border-t border-linea pt-4">
          <CategoryForm />
        </div>
      </section>
    </div>
  );
}
