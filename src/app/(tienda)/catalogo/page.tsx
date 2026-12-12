import Link from "next/link";
import type { Metadata } from "next";
import { X } from "lucide-react";
import { listCategories, listProducts } from "@/lib/catalog";
import { ProductGrid } from "@/components/ProductCard";

export const metadata: Metadata = { title: "Catálogo" };

export default async function Catalogo({ searchParams }: PageProps<"/catalogo">) {
  const sp = await searchParams;
  const categoria = typeof sp.categoria === "string" ? sp.categoria : undefined;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : undefined;
  const [categories, products] = await Promise.all([listCategories(), listProducts({ category: categoria, q })]);
  const current = categories.find((c) => c.slug === categoria);
  const withQ = (slug?: string) => {
    const p = new URLSearchParams();
    if (slug) p.set("categoria", slug);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/catalogo?${s}` : "/catalogo";
  };
  const tab = (active: boolean) =>
    `-mb-px block whitespace-nowrap border-b-2 py-3 text-sm font-medium transition-colors ${
      active ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:border-borde hover:text-tinta"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="text-3xl">{current?.name ?? "Catálogo"}</h1>
        <p className="text-sm text-tinta-2">
          {products.length} {products.length === 1 ? "producto" : "productos"}
        </p>
      </div>
      {q && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>
            Resultados para <strong className="font-semibold">“{q}”</strong>
          </span>
          <Link href={categoria ? `/catalogo?categoria=${categoria}` : "/catalogo"} className="inline-flex items-center gap-1 text-hoja hover:underline">
            <X size={14} aria-hidden /> Quitar búsqueda
          </Link>
        </p>
      )}
      <nav aria-label="Categorías" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]!">
        <ul className="flex min-w-max gap-6 border-b border-linea">
          <li>
            <Link href={withQ()} aria-current={!categoria ? "page" : undefined} className={tab(!categoria)}>
              Todo
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <Link href={withQ(c.slug)} aria-current={categoria === c.slug ? "page" : undefined} className={tab(categoria === c.slug)}>
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <ProductGrid products={products} />
    </div>
  );
}
