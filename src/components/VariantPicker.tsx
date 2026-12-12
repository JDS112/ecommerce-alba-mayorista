"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatARS } from "@/lib/format";
import { buttonPrimary } from "@/components/store-ui";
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
    return <p className="rounded-sm bg-error-suave p-4 text-sm text-error">Producto agotado por el momento.</p>;
  }

  const option = (active: boolean, disabled: boolean) =>
    `min-w-12 rounded-sm border px-3 py-2 text-sm transition-colors ${
      disabled ? "cursor-not-allowed border-linea text-apagado line-through" : active ? "border-noche bg-noche text-white" : "border-borde hover:border-noche"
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
                setAdded(false);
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
                setAdded(false);
              }}
              className={option(v.id === variantId, v.stock === 0)}
            >
              {v.size}
            </button>
          ))}
        </div>
        {selected && <p className="mt-2 text-xs text-hoja">{selected.stock} disponibles</p>}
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
          className="w-20 rounded-sm border border-borde bg-white px-3 py-2 text-base transition-colors hover:border-tinta-2 focus:border-hoja"
        />
      </div>
      {/* Phones: the buy bar is pinned to the bottom of the screen; from md up it sits inline. */}
      <div className="buybar fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-linea bg-white px-4 py-3 md:static md:z-auto md:block md:border-0 md:p-0">
        <div className="min-w-0 flex-1 text-sm md:hidden" role="status">
          {added ? (
            <p className="font-medium text-flor-tinta">
              Agregado al carrito.{" "}
              <Link href="/carrito" className="font-semibold underline">
                Ver carrito
              </Link>
            </p>
          ) : (
            <>
              <p className="truncate font-medium">{selected ? `${selected.color} · ${selected.size} · ${qty} u.` : product.name}</p>
              <p className="font-semibold text-flor-texto">
                {formatARS(product.priceWholesale)} <span className="font-normal">mayorista</span>
              </p>
            </>
          )}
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
          className={`${buttonPrimary} shrink-0 md:w-full`}
        >
          <ShoppingBag size={17} aria-hidden />
          {selected ? "Agregar al carrito" : "Elegí un talle"}
        </button>
      </div>
      {added && (
        <p className="hidden rounded-sm bg-flor-suave px-4 py-3 text-sm text-flor-tinta md:block" role="status">
          Agregado al carrito.{" "}
          <Link href="/carrito" className="font-semibold underline">
            Ver carrito
          </Link>
        </p>
      )}
    </div>
  );
}
