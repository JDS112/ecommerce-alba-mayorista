import Link from "next/link";
import { CartProvider } from "@/lib/cart";
import { CartButton } from "@/components/CartButton";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function TiendaLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([getUser(), getSettings()]);
  return (
    <CartProvider>
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <Link href="/" className="mr-auto text-lg font-semibold tracking-tight">
            {settings.store_name}
          </Link>
          <Link href="/catalogo" className="rounded-full px-3 py-1.5 text-sm hover:bg-neutral-100">
            Catálogo
          </Link>
          <Link href={user ? "/cuenta" : "/ingresar"} className="rounded-full px-3 py-1.5 text-sm hover:bg-neutral-100">
            {user ? "Mi cuenta" : "Ingresar"}
          </Link>
          <CartButton />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <footer className="border-t border-neutral-200 py-6 text-center text-xs text-neutral-500">
        {settings.store_name} · Precio mayorista comprando {settings.wholesale_min_qty}+ prendas
      </footer>
    </CartProvider>
  );
}
