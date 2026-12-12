import Image from "next/image";
import Link from "next/link";
import { User } from "lucide-react";
import { CartProvider } from "@/lib/cart";
import { CartButton } from "@/components/CartButton";
import { StoreSearch } from "@/components/StoreSearch";
import { getUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function TiendaLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([getUser(), getSettings()]);
  const icon = "inline-flex size-10 items-center justify-center rounded-sm text-tinta transition-colors hover:bg-niebla";
  return (
    <CartProvider>
      <div className="tienda flex flex-1 flex-col overflow-x-clip">
        <p className="bg-noche px-4 py-2 text-center text-xs text-noche-texto">
          Precio mayorista llevando <strong className="font-semibold text-white">{settings.wholesale_min_qty}+ prendas</strong>
          <span className="hidden sm:inline"> · podés combinar productos</span>
        </p>
        <header className="sticky top-0 z-30 border-b border-linea bg-white">
          <nav aria-label="Principal" className="relative mx-auto flex max-w-6xl items-center gap-1 px-4 py-2 sm:gap-3 md:gap-6">
            <Link href="/" aria-label={`${settings.store_name}, inicio`} className="shrink-0">
              <Image src="/brand/alba-logotipo.svg" alt="" width={128} height={65} unoptimized priority className="h-auto w-[100px] sm:w-[124px]" />
            </Link>
            <Link href="/catalogo" className="ml-2 text-sm font-medium text-tinta transition-colors hover:text-hoja sm:ml-0">
              Catálogo
            </Link>
            <div className="ml-auto flex items-center gap-1 md:flex-1 md:justify-end md:gap-3">
              <StoreSearch />
              <Link href={user ? "/cuenta" : "/ingresar"} aria-label={user ? "Mi cuenta" : "Ingresar"} title={user ? "Mi cuenta" : "Ingresar"} className={icon}>
                <User size={20} strokeWidth={1.75} aria-hidden />
              </Link>
              <CartButton />
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
        <footer className="border-t border-linea bg-niebla">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-8 text-center text-sm text-tinta-2 sm:flex-row sm:justify-between sm:text-left">
            <Image src="/brand/alba-logotipo.svg" alt={settings.store_name} width={96} height={49} unoptimized className="h-auto w-24" />
            <p>Venta mayorista y minorista · Precio mayorista comprando {settings.wholesale_min_qty}+ prendas</p>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}
