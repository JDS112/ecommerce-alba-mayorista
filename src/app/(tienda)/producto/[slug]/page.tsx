import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, sortSizes } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { formatARS } from "@/lib/format";
import { VariantPicker } from "@/components/VariantPicker";

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">) {
  const product = await getProduct((await params).slug);
  return { title: product?.name ?? "Producto" };
}

export default async function ProductoPage({ params }: PageProps<"/producto/[slug]">) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProduct(slug), getSettings()]);
  if (!product) notFound();
  const variants = [...product.variants].sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size));

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto md:grid md:overflow-visible">
        {product.images.length === 0 && <div className="aspect-[4/5] w-full rounded-lg bg-neutral-100" />}
        {product.images.map((src, i) => (
          <div key={src} className="relative aspect-[4/5] w-[85%] shrink-0 snap-center overflow-hidden rounded-lg bg-neutral-100 md:w-full">
            <Image src={src} alt={`${product.name} foto ${i + 1}`} fill sizes="(max-width: 768px) 85vw, 50vw" className="object-cover" priority={i === 0} />
          </div>
        ))}
      </div>
      <div className="space-y-5">
        {product.categories && (
          <Link href={`/catalogo?categoria=${product.categories.slug}`} className="text-sm text-neutral-500 hover:underline">
            {product.categories.name}
          </Link>
        )}
        <h1 className="text-2xl font-semibold">{product.name}</h1>
        <div>
          <p className="text-lg">Minorista {formatARS(product.price_retail)}</p>
          <p className="text-lg font-medium text-emerald-700">Mayorista {formatARS(product.price_wholesale)}</p>
          <p className="mt-1 text-sm text-neutral-500">
            Precio mayorista comprando {settings.wholesale_min_qty}+ prendas (podés combinar productos)
          </p>
        </div>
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
        {product.description && <p className="whitespace-pre-line text-neutral-700">{product.description}</p>}
      </div>
    </div>
  );
}
