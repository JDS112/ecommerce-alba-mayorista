"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { priceCart } from "@/lib/pricing";
import { formatARS } from "@/lib/format";

export function WholesaleNotice({ missing }: { missing: number }) {
  return missing === 0 ? (
    <p className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">¡Precio mayorista aplicado!</p>
  ) : (
    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      Te faltan {missing} {missing === 1 ? "prenda" : "prendas"} para precio mayorista.
    </p>
  );
}

export function CartView({ wholesaleMinQty }: { wholesaleMinQty: number }) {
  const { lines, ready, setQty, remove } = useCart();
  if (!ready) return null;
  if (lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-neutral-600">Tu carrito está vacío.</p>
        <Link href="/catalogo" className="mt-4 inline-block rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white">
          Ver catálogo
        </Link>
      </div>
    );
  }
  const cart = priceCart(lines, wholesaleMinQty);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Carrito</h1>
      <WholesaleNotice missing={cart.missingForWholesale} />
      <ul className="divide-y divide-neutral-200">
        {cart.lines.map((l) => (
          <li key={l.variantId} className="flex gap-3 py-4">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-neutral-100">
              {l.image && <Image src={l.image} alt={l.productName} fill sizes="80px" className="object-cover" />}
            </div>
            <div className="flex flex-1 flex-col">
              <Link href={`/producto/${l.slug}`} className="font-medium hover:underline">
                {l.productName}
              </Link>
              <span className="text-sm text-neutral-500">
                {l.color} · {l.size}
              </span>
              <div className="mt-auto flex items-center gap-3">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={999}
                  value={l.quantity}
                  aria-label={`Cantidad de ${l.productName} ${l.color} ${l.size}`}
                  onChange={(e) => setQty(l.variantId, Math.floor(Number(e.target.value) || 1))}
                  className="w-16 rounded-lg border border-neutral-300 px-2 py-1 text-base"
                />
                <button type="button" onClick={() => remove(l.variantId)} className="text-sm text-neutral-500 underline">
                  Quitar
                </button>
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="font-medium">{formatARS(l.lineTotal)}</div>
              <div className="text-neutral-500">{formatARS(l.unitPrice)} c/u</div>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t border-neutral-200 pt-4">
        <span>
          Subtotal ({cart.totalQty} prendas, precio {cart.priceType})
        </span>
        <span className="text-xl font-semibold">{formatARS(cart.subtotal)}</span>
      </div>
      <p className="text-xs text-neutral-500">El costo de envío se acuerda por WhatsApp.</p>
      <Link href="/checkout" className="block rounded-full bg-neutral-900 py-3 text-center text-sm font-medium text-white">
        Finalizar pedido
      </Link>
    </div>
  );
}
