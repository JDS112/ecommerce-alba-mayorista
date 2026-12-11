"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { CartLine } from "./pricing";

const KEY = "alba-cart-v1";

type Cart = {
  lines: CartLine[];
  ready: boolean;
  add(line: CartLine): void;
  setQty(variantId: string, qty: number): void;
  remove(variantId: string): void;
  clear(): void;
  count: number;
};

const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  // Read localStorage only after mount so server and first client render match (no hydration mismatch).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(saved)) setLines(saved);
    } catch {
      // Corrupt storage: start with an empty cart.
    }
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const cart: Cart = {
    lines,
    ready,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    add: (line) =>
      setLines((prev) => {
        const found = prev.find((l) => l.variantId === line.variantId);
        if (!found) return [...prev, line];
        return prev.map((l) => (l.variantId === line.variantId ? { ...l, quantity: l.quantity + line.quantity } : l));
      }),
    setQty: (variantId, qty) =>
      setLines((prev) => prev.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(1, Math.min(999, qty)) } : l))),
    remove: (variantId) => setLines((prev) => prev.filter((l) => l.variantId !== variantId)),
    clear: () => setLines([]),
  };

  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart fuera de CartProvider");
  return cart;
}
