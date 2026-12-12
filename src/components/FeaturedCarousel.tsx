"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import type { ProductSummary } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";

/**
 * Slow, endless strip of products. The track holds the list twice and slides by half its width,
 * so the loop has no seam. It pauses on hover, on keyboard focus and with the button (WCAG 2.2.2).
 */
export function FeaturedCarousel({ title, products, href }: { title: string; products: ProductSummary[]; href: string }) {
  const [paused, setPaused] = useState(false);
  // Repeat short lists so one copy is always wider than the strip; otherwise the loop shows a gap.
  const set = Array.from({ length: Math.ceil(8 / products.length) }, () => products).flat();
  const card = (p: ProductSummary, i: number) => (
    <li key={`${p.id}-${i}`} className="w-48 shrink-0 pr-4 sm:w-64 sm:pr-6">
      <ProductCard product={p} />
    </li>
  );

  return (
    <section aria-labelledby="destacados" className="marquee" data-paused={paused || undefined}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 id="destacados" className="text-2xl sm:text-3xl">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-4">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="marquee-toggle inline-flex items-center gap-1.5 rounded-sm border border-borde px-2.5 py-1.5 text-sm font-medium text-tinta-2 transition-colors hover:border-tinta-2 hover:text-tinta"
          >
            {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
            {paused ? "Reanudar" : "Pausar"}
          </button>
          <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-hoja hover:underline">
            Ver todo <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </div>
      <div className="marquee-viewport overflow-hidden">
        <div className="marquee-track flex w-max" style={{ "--marquee-duration": `${set.length * 7}s` } as React.CSSProperties}>
          <ul className="flex">{set.map(card)}</ul>
          <ul className="marquee-clone flex" aria-hidden inert>
            {set.map(card)}
          </ul>
        </div>
      </div>
    </section>
  );
}
