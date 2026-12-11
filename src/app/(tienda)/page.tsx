import Link from "next/link";
import { listCategories, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { ProductGrid } from "@/components/ProductCard";

export default async function Home() {
  const [categories, featured, settings] = await Promise.all([listCategories(), listProducts({ featured: true }), getSettings()]);
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-neutral-900 px-6 py-10 text-white">
        <h1 className="text-3xl font-semibold tracking-tight">{settings.store_name}</h1>
        <p className="mt-2 max-w-md text-neutral-300">
          Venta mayorista y minorista. Llevando {settings.wholesale_min_qty} prendas o más (podés combinar productos), todo el pedido va a
          precio mayorista.
        </p>
        <Link href="/catalogo" className="mt-6 inline-block rounded-full bg-white px-5 py-2.5 text-sm font-medium text-neutral-900">
          Ver catálogo
        </Link>
      </section>
      {categories.length > 0 && (
        <section className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Link key={c.id} href={`/catalogo?categoria=${c.slug}`} className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm hover:bg-neutral-100">
              {c.name}
            </Link>
          ))}
        </section>
      )}
      {featured.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold">Destacados</h2>
          <ProductGrid products={featured} />
        </section>
      )}
    </div>
  );
}
