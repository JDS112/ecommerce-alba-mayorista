"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Boxes, ClipboardList, LayoutDashboard, Settings, Shirt, Store, Users } from "lucide-react";

const NAV = [
  { href: "/admin", label: "Resumen", icon: LayoutDashboard },
  { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList, badge: "pedidos" },
  { href: "/admin/pos", label: "Punto de venta", icon: Store },
  { href: "/admin/productos", label: "Productos", icon: Shirt },
  { href: "/admin/stock", label: "Stock", icon: Boxes, badge: "stock" },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/configuracion", label: "Configuración", icon: Settings },
] as const;

type Props = { storeName: string; badges: { pedidos: number; stock: number } };

export function AdminNav({ storeName, badges }: Props) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <aside className="sticky top-0 z-20 bg-noche text-noche-texto md:h-screen md:w-60 md:shrink-0">
      <div className="flex items-center justify-between px-5 pb-1 pt-4 md:block md:px-6 md:pb-8 md:pt-7">
        <Link href="/admin" className="block text-2xl font-extrabold tracking-tight text-white">
          {storeName}
          <span aria-hidden className="mt-2 hidden h-1 w-7 bg-coral md:block" />
        </Link>
        <Link href="/" className="flex items-center gap-1 text-sm text-noche-tenue hover:text-white md:hidden">
          Tienda <ArrowUpRight size={14} aria-hidden />
        </Link>
      </div>
      <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none]! md:flex-col md:px-3 md:pb-0">
        {NAV.map(({ href, label, icon: Icon, ...rest }) => {
          const count = "badge" in rest ? badges[rest.badge] : 0;
          const on = active(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors duration-150 ${
                on ? "bg-noche-2 text-white" : "hover:bg-noche-2/60 hover:text-white"
              }`}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden className={on ? "text-coral" : "text-noche-tenue"} />
              <span>{label}</span>
              {count > 0 && (
                <span className="ml-auto rounded-full bg-coral px-2 text-xs font-extrabold leading-5 text-noche" aria-label={`${count} pendientes`}>
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <Link href="/" className="absolute bottom-6 left-6 hidden items-center gap-1 text-sm text-noche-tenue hover:text-white md:flex">
        Ver tienda <ArrowUpRight size={14} aria-hidden />
      </Link>
    </aside>
  );
}
