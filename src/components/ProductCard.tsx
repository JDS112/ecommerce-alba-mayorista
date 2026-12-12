import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatARS } from "@/lib/format";
import type { ProductSummary } from "@/lib/catalog";

export function ProductCard({ product }: { product: ProductSummary }) {
  const soldOut = !product.variants.some((v) => v.stock > 0);
  return (
    <Link href={`/producto/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-niebla">
        {product.images[0] && (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, 25vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${soldOut ? "opacity-60 grayscale" : ""}`}
          />
        )}
        {product.images[1] && !soldOut && (
          // Hover shows the product's second photo, a common way to preview fit and back view.
          <Image
            src={product.images[1]}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, 25vw"
            className="object-cover opacity-0 transition-[opacity,transform] duration-500 group-hover:scale-[1.03] group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-noche px-3 py-2.5 text-xs font-semibold text-white opacity-0 transition duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:translate-y-full motion-safe:group-hover:translate-y-0 motion-safe:group-focus-visible:translate-y-0"
        >
          Ver producto <ArrowRight size={14} />
        </span>
        {soldOut && <span className="absolute left-2 top-2 rounded-sm bg-white px-2 py-1 text-xs font-semibold text-error">Agotado</span>}
      </div>
      <h3 className="mt-3 text-sm font-medium leading-snug group-hover:underline">{product.name}</h3>
      <p className="mt-1 text-sm font-semibold text-flor-texto">
        {formatARS(product.price_wholesale)} <span className="font-normal">mayorista</span>
      </p>
      <p className="text-xs text-tinta-2">{formatARS(product.price_retail)} minorista</p>
    </Link>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) return <p className="rounded-md bg-niebla py-12 text-center text-tinta-2">No encontramos productos.</p>;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
