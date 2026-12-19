"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Boxes, CalendarDays, ClipboardList, Images, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, Settings, Shirt, Store, Truck, UserCog, Users } from "lucide-react";
import { adminSignOutAction } from "@/app/admin/actions";

type Item = { href: string; label: string; icon: typeof Store; badge?: "pedidos" | "stock"; owner?: true };

// Grouped by what the person is doing; group names are plain sentence-case text, not kickers.
const GROUPS: { label: string; items: Item[] }[] = [
  {
    label: "Día a día",
    items: [
      { href: "/admin", label: "Resumen", icon: LayoutDashboard },
      { href: "/admin/pedidos", label: "Pedidos", icon: ClipboardList, badge: "pedidos" },
      { href: "/admin/pos", label: "Punto de venta", icon: Store },
    ],
  },
  {
    label: "Mercadería",
    items: [
      { href: "/admin/productos", label: "Productos", icon: Shirt, owner: true },
      { href: "/admin/stock", label: "Stock", icon: Boxes, badge: "stock" },
      { href: "/admin/compras", label: "Compras", icon: Truck, owner: true },
      { href: "/admin/imagenes", label: "Imágenes", icon: Images, owner: true },
    ],
  },
  {
    label: "Gente",
    items: [
      { href: "/admin/clientes", label: "Clientes", icon: Users },
      { href: "/admin/empleados", label: "Empleados", icon: UserCog, owner: true },
      { href: "/admin/turnos", label: "Turnos", icon: CalendarDays, owner: true },
    ],
  },
];
const SETTINGS: Item = { href: "/admin/configuracion", label: "Configuración", icon: Settings, owner: true };

type Props = {
  storeName: string;
  badges: { pedidos: number; stock: number };
  user: { name: string; email: string; role: "duena" | "vendedor" };
  initialCollapsed: boolean;
};

const NAV_COOKIE = "admin-nav"; // read by app/admin/layout.tsx

const initials = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export function AdminNav({ storeName, badges, user, initialCollapsed }: Props) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "open"}; path=/admin; max-age=31536000; samesite=lax`;
  };

  // Collapsing is a desktop affordance; on phones the nav is a top bar.
  const c = collapsed;
  const allowed = (n: Item) => user.role === "duena" || !n.owner;

  const link = ({ href, label, icon: Icon, badge }: Item) => {
    const count = badge ? badges[badge] : 0;
    const on = active(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={on ? "page" : undefined}
        title={c ? label : undefined}
        className={`relative flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-medium transition-colors duration-150 ${
          on ? "bg-noche-2 text-white" : "hover:bg-noche-2/60 hover:text-white"
        } ${c ? "md:justify-center md:px-0 md:py-2.5" : ""}`}
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden className={`shrink-0 ${on ? "text-flor" : "text-noche-tenue"}`} />
        <span className={c ? "md:sr-only" : ""}>{label}</span>
        {count > 0 && (
          <span
            className={`ml-auto rounded-full bg-flor px-2 text-xs font-extrabold leading-5 text-noche tabular-nums ${
              c ? "md:absolute md:right-1.5 md:top-1 md:ml-0 md:px-1.5 md:text-[10px] md:leading-4" : ""
            }`}
            aria-label={`${count} pendientes`}
          >
            {count}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside
      className={`sticky top-0 z-20 flex flex-col bg-noche text-noche-texto print:hidden md:h-screen md:shrink-0 md:transition-[width] md:duration-200 md:ease-out ${c ? "md:w-[76px]" : "md:w-60"}`}
    >
      <div className={`flex items-center justify-between gap-2 px-5 pb-1 pt-4 md:pb-7 md:pt-6 ${c ? "md:flex-col md:px-3" : "md:px-6"}`}>
        <Link href="/admin" aria-label={`${storeName} · Resumen`} className={`block shrink-0 ${c ? "md:hidden" : ""}`}>
          <Image src="/brand/alba-logotipo-blanco.svg" alt="" width={79} height={40} unoptimized priority className="h-10 w-auto md:hidden" />
          <Image src="/brand/alba-logotipo-blanco.svg" alt="" width={150} height={76} unoptimized priority className="hidden h-auto w-[150px] md:block" />
        </Link>
        {c ? (
          // Collapsed: the whole header is one big expand target, so it can't be missed.
          <button
            type="button"
            onClick={toggle}
            aria-expanded={false}
            aria-label="Expandir menú"
            title="Expandir menú"
            className="group hidden w-full flex-col items-center gap-2 rounded-xl py-2 text-white transition-colors hover:bg-noche-2 md:flex"
          >
            <Image src="/brand/alba-isotipo-blanco.svg" alt="" width={44} height={44} unoptimized priority className="size-11" />
            <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden className="text-noche-texto group-hover:text-white" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggle}
            aria-expanded
            aria-label="Contraer menú"
            title="Contraer menú"
            className="hidden size-9 items-center justify-center rounded-lg text-noche-tenue transition-colors hover:bg-noche-2 hover:text-white md:inline-flex"
          >
            <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden />
          </button>
        )}
        <div className="flex items-center gap-1 md:hidden">
          <Link href="/" className="flex items-center gap-1 px-2 text-sm text-noche-tenue hover:text-white">
            Tienda <ArrowUpRight size={14} aria-hidden />
          </Link>
          <form action={adminSignOutAction}>
            <button aria-label={`Cerrar sesión (${user.email})`} className="inline-flex size-9 items-center justify-center rounded-lg text-noche-tenue hover:bg-noche-2 hover:text-white">
              <LogOut size={17} aria-hidden />
            </button>
          </form>
        </div>
      </div>

      <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none]! md:flex-col md:gap-5 md:overflow-y-auto md:pb-4">
        {GROUPS.map((g, i) => {
          const items = g.items.filter(allowed);
          if (items.length === 0) return null;
          return (
            <div key={g.label} role="group" aria-label={g.label} className="flex shrink-0 gap-1 md:flex-col md:gap-0.5">
              <p aria-hidden className={`hidden px-3 pb-1.5 text-xs font-medium text-noche-tenue ${c ? "" : "md:block"}`}>
                {g.label}
              </p>
              {/* Collapsed: a hairline stands in for the group name. */}
              {c && i > 0 && <span aria-hidden className="mx-3 mb-2 hidden border-t border-noche-2 md:block" />}
              {items.map(link)}
            </div>
          );
        })}
        {/* Phones keep every destination in the one scrolling bar; desktop shows it in the footer. */}
        {allowed(SETTINGS) && <div className="flex shrink-0 md:hidden">{link(SETTINGS)}</div>}
      </nav>

      <div className="mt-auto hidden space-y-1 px-3 pb-4 md:block">
        {allowed(SETTINGS) && link(SETTINGS)}
        <Link
          href="/"
          title={c ? "Ver tienda" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-noche-tenue transition-colors hover:bg-noche-2/60 hover:text-white ${c ? "justify-center px-0" : ""}`}
        >
          <ArrowUpRight size={18} strokeWidth={1.75} aria-hidden className="shrink-0" />
          <span className={c ? "sr-only" : ""}>Ver tienda</span>
        </Link>
        <div className={`flex items-center gap-3 border-t border-noche-2 pt-4 ${c ? "flex-col" : ""}`}>
          <span
            aria-hidden
            title={c ? `${user.name} · ${user.email}` : undefined}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-hoja text-sm font-bold text-white"
          >
            {initials(user.name) || "?"}
          </span>
          <div className={`min-w-0 flex-1 ${c ? "sr-only" : ""}`}>
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-noche-tenue" title={user.email}>
              {user.role === "duena" ? "Dueña" : "Vendedor"} · {user.email}
            </p>
          </div>
          <form action={adminSignOutAction}>
            <button
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex size-9 items-center justify-center rounded-lg text-noche-tenue transition-colors hover:bg-noche-2 hover:text-white"
            >
              <LogOut size={17} strokeWidth={1.75} aria-hidden />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
