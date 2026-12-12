"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { useCart } from "@/lib/cart";
import type { CartLine } from "@/lib/pricing";

/** Puts an old order back in the cart at today's prices, capped at what is in stock now; sold-out or deleted items are skipped and counted. */
export function RepeatOrder({ lines, skipped }: { lines: CartLine[]; skipped: number }) {
  const { add } = useCart();
  const [done, setDone] = useState<number | null>(null);

  if (done !== null)
    return (
      <p role="status" className="text-sm text-flor-tinta">
        Agregamos {done} {done === 1 ? "prenda" : "prendas"} al carrito
        {skipped > 0 && ` (${skipped} ${skipped === 1 ? "ya no está disponible" : "ya no están disponibles"})`}.{" "}
        <Link href="/carrito" className="font-semibold underline">
          Ver carrito
        </Link>
      </p>
    );

  return (
    <button
      type="button"
      disabled={lines.length === 0}
      onClick={() => {
        lines.forEach(add);
        setDone(lines.reduce((n, l) => n + l.quantity, 0));
      }}
      className="inline-flex items-center gap-2 rounded-sm border border-noche px-4 py-2 text-sm font-semibold text-tinta transition-colors hover:bg-niebla disabled:border-borde disabled:text-tinta-2"
      title={lines.length === 0 ? "Ninguna prenda de este pedido tiene stock hoy" : undefined}
    >
      <RotateCcw size={15} aria-hidden /> {lines.length === 0 ? "Sin stock para repetir" : "Repetir pedido"}
    </button>
  );
}
