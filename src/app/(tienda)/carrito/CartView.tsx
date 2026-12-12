"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { priceCart } from "@/lib/pricing";
import { formatARS } from "@/lib/format";
import { buttonPrimary } from "@/components/store-ui";

export function WholesaleNotice({ missing }: { missing: number }) {
  return missing === 0 ? (
    <p className="rounded-sm bg-flor-suave p-3 text-sm font-medium text-flor-tinta">¡Precio mayorista aplicado!</p>
  ) : (
    <p className="rounded-sm bg-niebla p-3 text-sm text-tinta">
      Te faltan {missing} {missing === 1 ? "prenda" : "prendas"} para precio mayorista.
    </p>
  );
}

export function CartView({ wholesaleMinQty }: { wholesaleMinQty: number }) {
  const { lines, ready, setQty, remove } = useCart();
  if (!ready) return null;
  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center rounded-md bg-niebla px-6 py-12 text-center">
        <Image src="/brand/alba-isotipo.svg" alt="" width={64} height={64} unoptimized className="size-16" />
        <h1 className="mt-4 text-2xl">Carrito</h1>
        <p className="mt-1 text-tinta-2">Tu carrito está vacío.</p>
        <Link href="/catalogo" className={`${buttonPrimary} mt-5`}>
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
      <ul className="divide-y divide-linea">
        {cart.lines.map((l) => (
          <li key={l.variantId} className="flex gap-3 py-4">
            <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-niebla">
              {l.image && <Image src={l.image} alt={l.productName} fill sizes="80px" className="object-cover" />}
            </div>
            <div className="flex flex-1 flex-col">
              <Link href={`/producto/${l.slug}`} className="font-medium hover:underline">
                {l.productName}
              </Link>
              <span className="text-sm text-hoja">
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
                  className="w-16 rounded-sm border border-borde bg-white px-2 py-1 text-base transition-colors hover:border-tinta-2 focus:border-hoja"
                />
                <button type="button" onClick={() => remove(l.variantId)} className="text-sm text-tinta-2 underline">
                  Quitar
                </button>
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="font-medium">{formatARS(l.lineTotal)}</div>
              <div className="text-tinta-2">{formatARS(l.unitPrice)} c/u</div>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t border-linea pt-4">
        <span>
          Subtotal ({cart.totalQty} prendas, precio {cart.priceType})
        </span>
        <span className="text-xl font-semibold">{formatARS(cart.subtotal)}</span>
      </div>
      <p className="text-xs text-tinta-2">El costo de envío se acuerda por WhatsApp.</p>
      <Link href="/checkout" className={`${buttonPrimary} w-full`}>
        Finalizar pedido
      </Link>
    </div>
  );
}
