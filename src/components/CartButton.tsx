"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";

export function CartButton() {
  const { count } = useCart();
  return (
    <Link href="/carrito" className="relative rounded-full px-3 py-1.5 text-sm font-medium hover:bg-neutral-100">
      Carrito
      {count > 0 && (
        <span className="ml-1 inline-flex min-w-5 justify-center rounded-full bg-neutral-900 px-1.5 text-xs leading-5 text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
