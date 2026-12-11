import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Panel", template: "%s | Panel Alba" }, robots: { index: false } };

const NAV = [
  ["/admin", "Resumen"],
  ["/admin/pedidos", "Pedidos"],
  ["/admin/pos", "Punto de venta"],
  ["/admin/productos", "Productos"],
  ["/admin/stock", "Stock"],
  ["/admin/clientes", "Clientes"],
  ["/admin/configuracion", "Configuración"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 md:flex-row">
      <nav className="flex gap-1 overflow-x-auto border-b border-neutral-200 bg-white p-2 md:w-52 md:shrink-0 md:flex-col md:border-b-0 md:border-r md:p-4">
        <Link href="/" className="mb-2 hidden px-3 text-sm text-neutral-500 hover:underline md:block">
          ← Ver tienda
        </Link>
        {NAV.map(([href, label]) => (
          <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium hover:bg-neutral-100">
            {label}
          </Link>
        ))}
      </nav>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
