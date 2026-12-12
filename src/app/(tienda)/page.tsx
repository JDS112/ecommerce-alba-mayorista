import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isUploadedPhoto, listCategories, listCategoryCovers, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { formatARS } from "@/lib/format";
import { ProductGrid } from "@/components/ProductCard";
import { FeaturedCarousel } from "@/components/FeaturedCarousel";
import { buttonPrimary, buttonSecondary } from "@/components/store-ui";

function SectionHead({ title, href, id }: { title: string; href?: string; id?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <h2 id={id} className="text-2xl sm:text-3xl">
        {title}
      </h2>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-hoja hover:underline">
          Ver todo <ArrowRight size={15} aria-hidden />
        </Link>
      )}
    </div>
  );
}

export default async function Home() {
  const [categories, covers, featured, latest, settings] = await Promise.all([
    listCategories(),
    listCategoryCovers(),
    listProducts({ featured: true }),
    listProducts(),
    getSettings(),
  ]);
  // Prefer a photo uploaded to Storage over seed placeholders for the hero.
  const hero = latest.find((p) => isUploadedPhoto(p.images[0])) ?? latest.find((p) => p.images[0]);
  const min = settings.wholesale_min_qty;
  const steps = [
    { title: "Elegí tus prendas", text: "Sumá al carrito los colores y talles que quieras, de uno o varios productos." },
    { title: `Llegá a ${min} prendas`, text: "Combinando productos, todo el pedido pasa a precio mayorista. Si no llegás, pagás precio minorista." },
    { title: "Cerramos por WhatsApp", text: "Enviás el pedido y coordinamos con vos el pago y la entrega." },
  ];

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Full-bleed: breaks out of the store's max-w-6xl main; the text column re-aligns to that container's left edge. */}
      <section className="mx-[calc(50%-50vw)] -mt-6 grid bg-niebla sm:-mt-8 md:grid-cols-2">
        <div className="flex md:justify-end">
          <div className="flex w-full flex-col items-start justify-center gap-7 px-4 py-12 md:max-w-xl md:py-20 md:pr-12 lg:pr-16">
            <h1>
              <Image src="/brand/alba-logotipo.svg" alt={settings.store_name} width={320} height={163} unoptimized priority className="h-auto w-60 sm:w-80" />
            </h1>
            <p className="max-w-md text-pretty text-tinta-2 sm:text-lg">
              Venta mayorista y minorista. Llevando <strong className="font-semibold text-flor-texto">{min} prendas o más</strong> (podés combinar productos),
              todo el pedido va a precio mayorista.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/catalogo" className={buttonPrimary}>
                Ver catálogo
              </Link>
              <a href="#como-comprar" className={buttonSecondary}>
                Cómo comprar
              </a>
            </div>
          </div>
        </div>
        {hero && (
          <Link href={`/producto/${hero.slug}`} className="group relative block aspect-[4/5] sm:aspect-[4/3] md:aspect-auto md:min-h-[min(640px,calc(100svh-8rem))]">
            <Image src={hero.images[0]} alt={hero.name} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover object-[50%_20%]" />
            <span className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 rounded-sm bg-white px-4 py-3 text-sm md:right-auto md:min-w-72">
              <span className="min-w-0 truncate font-semibold group-hover:underline">{hero.name}</span>
              <span className="shrink-0 font-semibold text-flor-texto">
                {formatARS(hero.price_wholesale)} <span className="font-normal">mayorista</span>
              </span>
            </span>
          </Link>
        )}
      </section>

      {categories.length > 0 && (
        <section aria-labelledby="categorias">
          <SectionHead id="categorias" title="Categorías" href="/catalogo" />
          <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/catalogo?categoria=${c.slug}`} className="group block">
                  <span className="relative block aspect-[3/4] overflow-hidden rounded-md bg-niebla">
                    {(c.image ?? covers[c.slug]) ? (
                      <Image src={c.image ?? covers[c.slug]} alt="" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <Image src="/brand/alba-isotipo.svg" alt="" width={72} height={72} unoptimized className="absolute left-1/2 top-1/2 size-18 -translate-1/2 opacity-25" />
                    )}
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-2">
                    <span className="font-semibold group-hover:underline">{c.name}</span>
                    <ArrowRight size={17} aria-hidden className="text-hoja transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featured.length > 0 && (
        <FeaturedCarousel title="Destacados" products={featured.slice(0, 8)} href="/catalogo" />
      )}

      <section id="como-comprar" aria-labelledby="como-comprar-titulo" className="scroll-mt-24 rounded-md bg-niebla px-6 py-10 sm:px-10 sm:py-14">
        <h2 id="como-comprar-titulo" className="text-2xl sm:text-3xl">
          Cómo comprar
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-10">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-borde pt-5">
              <span aria-hidden className="block font-[family-name:var(--font-caslon)] text-4xl font-bold text-hoja">
                {i + 1}
              </span>
              <h3 className={`mt-3 font-semibold ${i === 1 ? "text-flor-texto" : ""}`}>{s.title}</h3>
              <p className="mt-1 text-sm text-tinta-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {latest.length > 0 && (
        <section>
          <SectionHead title="Novedades" href="/catalogo" />
          <ProductGrid products={latest.slice(0, 8)} />
        </section>
      )}
    </div>
  );
}
