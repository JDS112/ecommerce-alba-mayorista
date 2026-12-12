"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";

export function CartButton() {
  const { count } = useCart();
  return (
    <Link
      href="/carrito"
      aria-label={count > 0 ? `Carrito, ${count} ${count === 1 ? "prenda" : "prendas"}` : "Carrito"}
      title="Carrito"
      className="relative inline-flex size-10 items-center justify-center rounded-sm text-tinta transition-colors hover:bg-niebla"
    >
      <ShoppingBag size={20} strokeWidth={1.75} aria-hidden />
      {count > 0 && (
        <span aria-hidden className="absolute right-0.5 top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[3px] bg-flor px-1 text-[11px] font-bold leading-none text-noche tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}
