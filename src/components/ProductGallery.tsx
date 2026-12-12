"use client";

import { useRef, useState } from "react";
import Image from "next/image";

/** Swipeable main photo (scroll-snap) with thumbnails; the thumbnails and the swipe drive one index. */
export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  if (images.length === 0) return <div className="aspect-[4/5] w-full rounded-md bg-niebla" />;

  const go = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setIndex(i);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-md bg-niebla [scrollbar-width:none]!"
          aria-label={`Fotos de ${name}`}
          role="region"
          tabIndex={0}
        >
          {images.map((src, i) => (
            <div key={src} className="relative aspect-[4/5] w-full shrink-0 snap-center">
              <Image src={src} alt={`${name}, foto ${i + 1} de ${images.length}`} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" priority={i === 0} />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-sm bg-white px-2 py-1 text-xs font-semibold tabular-nums" aria-hidden>
            {index + 1} / {images.length}
          </span>
        )}
      </div>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Ver foto ${i + 1}`}
                aria-current={i === index}
                className={`relative block aspect-square w-full overflow-hidden rounded-sm border-2 transition-colors ${i === index ? "border-noche" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                <Image src={src} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
