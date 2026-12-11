import Link from "next/link";
import type { Metadata } from "next";
import { listCategories, listProducts } from "@/lib/catalog";
import { ProductGrid } from "@/components/ProductCard";

export const metadata: Metadata = { title: "Catálogo" };

export default async function Catalogo({ searchParams }: PageProps<"/catalogo">) {
  const sp = await searchParams;
  const categoria = typeof sp.categoria === "string" ? sp.categoria : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const [categories, products] = await Promise.all([listCategories(), listProducts({ category: categoria, q })]);
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm ${active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 hover:bg-neutral-100"}`;
  return (
    <div className="space-y-6">
      <form className="flex gap-2" action="/catalogo">
        {categoria && <input type="hidden" name="categoria" value={categoria} />}
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar productos"
          aria-label="Buscar productos"
          className="w-full rounded-full border border-neutral-300 px-4 py-2 text-base"
        />
        <button className="rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white">Buscar</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Link href="/catalogo" className={chip(!categoria)}>
          Todo
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={`/catalogo?categoria=${c.slug}`} className={chip(categoria === c.slug)}>
            {c.name}
          </Link>
        ))}
      </div>
      <ProductGrid products={products} />
    </div>
  );
}
