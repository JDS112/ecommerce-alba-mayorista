"use client";

import { useState } from "react";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import type { Variant } from "@/lib/catalog";

type Props = {
  product: { id: string; name: string; slug: string; image: string | null; priceRetail: number; priceWholesale: number };
  variants: Variant[]; // already sorted by color, then size
};

export function VariantPicker({ product, variants }: Props) {
  const { add } = useCart();
  const colors = [...new Set(variants.map((v) => v.color))];
  const [color, setColor] = useState(colors.find((c) => variants.some((v) => v.color === c && v.stock > 0)) ?? colors[0]);
  const sizes = variants.filter((v) => v.color === color);
  const [variantId, setVariantId] = useState<string | null>(null);
  const selected = sizes.find((v) => v.id === variantId) ?? null;
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (variants.length === 0 || !variants.some((v) => v.stock > 0)) {
    return <p className="rounded-lg bg-neutral-100 p-4 text-sm">Producto agotado por el momento.</p>;
  }

  const option = (active: boolean, disabled: boolean) =>
    `min-w-12 rounded-lg border px-3 py-2 text-sm ${
      disabled ? "cursor-not-allowed border-neutral-200 text-neutral-400 line-through" : active ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 hover:border-neutral-900"
    }`;

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Color: {color}</legend>
        <div className="flex flex-wrap gap-2">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === color}
              onClick={() => {
                setColor(c);
                setVariantId(null);
                setQty(1);
              }}
              className={option(c === color, false)}
            >
              {c}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Talle</legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={v.stock === 0}
              aria-pressed={v.id === variantId}
              aria-label={v.stock === 0 ? `${v.size} sin stock` : v.size}
              onClick={() => {
                setVariantId(v.id);
                setQty(1);
              }}
              className={option(v.id === variantId, v.stock === 0)}
            >
              {v.size}
            </button>
          ))}
        </div>
        {selected && <p className="mt-2 text-xs text-neutral-500">{selected.stock} disponibles</p>}
      </fieldset>
      <div className="flex items-center gap-3">
        <label htmlFor="qty" className="text-sm font-medium">
          Cantidad
        </label>
        <input
          id="qty"
          type="number"
          inputMode="numeric"
          min={1}
          max={selected?.stock ?? 1}
          value={qty}
          disabled={!selected}
          onChange={(e) => setQty(Math.max(1, Math.min(selected?.stock ?? 1, Math.floor(Number(e.target.value) || 1))))}
          className="w-20 rounded-lg border border-neutral-300 px-3 py-2 text-base"
        />
      </div>
      <button
        type="button"
        disabled={!selected}
        onClick={() => {
          if (!selected) return;
          add({
            variantId: selected.id,
            productId: product.id,
            productName: product.name,
            slug: product.slug,
            image: product.image,
            color: selected.color,
            size: selected.size,
            quantity: qty,
            priceRetail: product.priceRetail,
            priceWholesale: product.priceWholesale,
          });
          setAdded(true);
        }}
        className="w-full rounded-full bg-neutral-900 py-3 text-sm font-medium text-white disabled:bg-neutral-300"
      >
        {selected ? "Agregar al carrito" : "Elegí un talle"}
      </button>
      {added && (
        <p className="text-sm text-emerald-700" role="status">
          Agregado. <Link href="/carrito" className="underline">Ver carrito</Link>
        </p>
      )}
    </div>
  );
}
