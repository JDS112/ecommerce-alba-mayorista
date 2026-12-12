import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, listProducts, sortSizes } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { formatARS } from "@/lib/format";
import { VariantPicker } from "@/components/VariantPicker";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductGrid } from "@/components/ProductCard";

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">) {
  const product = await getProduct((await params).slug);
  return { title: product?.name ?? "Producto" };
}

export default async function ProductoPage({ params }: PageProps<"/producto/[slug]">) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!product) notFound();
  const variants = [...product.variants].sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size));
  // Same category first, topped up from the whole catalog so the section shows even in thin categories.
  const [sameCat, all] = await Promise.all([product.categories ? listProducts({ category: product.categories.slug }) : [], listProducts()]);
  const related = [...sameCat, ...all].filter((p, i, list) => p.id !== product.id && list.findIndex((q) => q.id === p.id) === i).slice(0, 4);
  const saving = product.price_retail - product.price_wholesale;
  const pct = Math.round((saving / product.price_retail) * 100);
  const min = settings.wholesale_min_qty;

  return (
    <div className="space-y-16">
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <ProductGallery images={product.images} name={product.name} />
        <div className="space-y-6 md:sticky md:top-24 md:self-start">
          <div className="space-y-2">
            <nav aria-label="Ruta" className="text-sm text-hoja">
              <Link href="/catalogo" className="hover:underline">
                Catálogo
              </Link>
              {product.categories && (
                <>
                  {" / "}
                  <Link href={`/catalogo?categoria=${product.categories.slug}`} className="hover:underline">
                    {product.categories.name}
                  </Link>
                </>
              )}
            </nav>
            <h1 className="text-3xl leading-tight sm:text-4xl">{product.name}</h1>
          </div>

          <dl className="divide-y divide-linea border-y border-linea">
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm text-tinta-2">Precio minorista</dt>
              <dd className="text-lg tabular-nums">{formatARS(product.price_retail)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-sm font-medium text-flor-texto">Precio mayorista · {min}+ prendas</dt>
              <dd className="text-2xl font-semibold tabular-nums text-flor-texto">{formatARS(product.price_wholesale)}</dd>
            </div>
          </dl>
          {saving > 0 && (
            <p className="rounded-sm bg-flor-suave px-4 py-3 text-sm text-flor-tinta">
              A precio mayorista ahorrás <strong className="font-semibold">{formatARS(saving)} por prenda</strong> ({pct}% menos). Podés combinar productos para
              llegar a {min} prendas.
            </p>
          )}

          <VariantPicker
            product={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              image: product.images[0] ?? null,
              priceRetail: product.price_retail,
              priceWholesale: product.price_wholesale,
            }}
            variants={variants}
          />

          {product.description && (
            <section aria-labelledby="descripcion" className="border-t border-linea pt-5">
              <h2 id="descripcion" className="text-lg">
                Descripción
              </h2>
              <p className="mt-2 whitespace-pre-line text-tinta-2">{product.description}</p>
            </section>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="relacionados">
          <h2 id="relacionados" className="mb-5 text-2xl sm:text-3xl">
            También te puede gustar
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
