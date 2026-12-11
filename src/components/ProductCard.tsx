import Image from "next/image";
import Link from "next/link";
import { formatARS } from "@/lib/format";
import type { ProductSummary } from "@/lib/catalog";

export function ProductCard({ product }: { product: ProductSummary }) {
  const soldOut = !product.variants.some((v) => v.stock > 0);
  return (
    <Link href={`/producto/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-neutral-100">
        {product.images[0] && (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}
        {soldOut && (
          <span className="absolute left-2 top-2 rounded bg-neutral-900 px-2 py-0.5 text-xs font-medium text-white">Agotado</span>
        )}
      </div>
      <h3 className="mt-2 text-sm font-medium">{product.name}</h3>
      <p className="text-sm">Minorista {formatARS(product.price_retail)}</p>
      <p className="text-sm text-emerald-700">Mayorista {formatARS(product.price_wholesale)}</p>
    </Link>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) return <p className="py-10 text-center text-neutral-500">No encontramos productos.</p>;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
