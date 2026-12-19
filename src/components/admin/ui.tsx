import Link from "next/link";
import { ArrowLeft, Ban, Banknote, ChevronLeft, ChevronRight, ClipboardCheck, Inbox, PackageCheck, Truck, type LucideIcon } from "lucide-react";
import { PER_PAGE } from "@/lib/paging";
import type { OrderStatus } from "@/lib/orders";
import { STATUS_LABEL } from "@/lib/orders";

export const inputClass =
  "w-full rounded-lg border border-borde bg-white px-3 py-2 text-base text-tinta placeholder:text-apagado transition-colors hover:border-tinta-2 focus:border-hoja";
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-noche px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado";
export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-linea bg-white px-4 py-2 text-sm font-semibold text-tinta transition-colors hover:border-dia hover:bg-niebla disabled:opacity-50";
export const panelBox = "rounded-2xl bg-white p-5 md:p-6";
export const tableClass = "w-full text-left text-sm";
export const thClass = "px-4 py-3 text-xs font-medium text-tinta-2";
export const tdClass = "px-4 py-3";

export function PageHeader({ title, sub, action, back }: { title: string; sub?: React.ReactNode; action?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-6 space-y-3">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
          <ArrowLeft size={15} aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-balance">{title}</h1>
          {sub && <p className="mt-1 text-sm text-tinta-2">{sub}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

/** Underline tabs between sibling pages of one section (same look as the Stock filter tabs). */
export function SectionTabs({ tabs, current }: { tabs: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Secciones" className="flex gap-6 border-b border-linea">
      {tabs.map((t) => {
        const on = t.href === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${on ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:text-tinta"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * "1–50 de 230" plus Anterior / Siguiente. Links keep every other query param and only change ?p=.
 * Shows nothing when everything fits in one page.
 */
export function Pagination({
  path,
  params,
  page,
  total,
  per = PER_PAGE,
}: {
  path: string;
  params: Record<string, string | string[] | undefined>;
  page: number;
  total: number;
  per?: number;
}) {
  const pages = Math.max(1, Math.ceil(total / per));
  if (pages === 1 && page === 1) return null;
  const to = (n: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (k !== "p" && typeof v === "string" && v) q.set(k, v);
    if (n > 1) q.set("p", String(n));
    const s = q.toString();
    return s ? `${path}?${s}` : path;
  };
  const from = Math.min(total, (page - 1) * per + 1);
  const until = Math.min(total, page * per);
  const off = "pointer-events-none opacity-40";
  return (
    <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-tinta-2 tabular-nums">
        {total === 0 || from > total ? (
          `Página ${page} de ${pages}`
        ) : (
          <>
            <strong className="font-semibold text-tinta">
              {from}–{until}
            </strong>{" "}
            de {total.toLocaleString("es-AR")}
          </>
        )}
      </p>
      <div className="flex gap-2">
        <Link href={to(Math.min(page - 1, pages))} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={`${secondaryButton} ${page <= 1 ? off : ""}`}>
          <ChevronLeft size={16} aria-hidden /> Anterior
        </Link>
        <Link href={to(page + 1)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined} className={`${secondaryButton} ${page >= pages ? off : ""}`}>
          Siguiente <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
    </nav>
  );
}

export const PRODUCT_TABS = [
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/productos/categorias", label: "Categorías" },
];

/** One icon per order status, so it reads at a glance and not only by color. */
export const STATUS_ICON: Record<OrderStatus, LucideIcon> = {
  nuevo: Inbox,
  confirmado: ClipboardCheck,
  pagado: Banknote,
  enviado: Truck,
  entregado: PackageCheck,
  cancelado: Ban,
};

export function StatusPill({ status }: { status: OrderStatus }) {
  const Icon = STATUS_ICON[status];
  const tone =
    status === "nuevo"
      ? "bg-flor-suave text-flor-tinta"
      : status === "cancelado"
        ? "bg-niebla text-apagado line-through"
        : status === "entregado"
          ? "bg-ok-suave text-ok"
          : "bg-niebla text-tinta-2";
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 pl-2 pr-2.5 text-xs font-bold ${tone}`}>
      <Icon size={13} strokeWidth={2.25} aria-hidden className="shrink-0 no-underline" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-tinta-2">{children}</p>;
}

export function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input className={inputClass} {...props} />
    </label>
  );
}

export function Feedback({ state }: { state: { error?: string; message?: string } | undefined }) {
  if (state?.error) return <p role="alert" className="rounded-lg bg-error-suave p-3 text-sm text-error">{state.error}</p>;
  if (state?.message) return <p role="status" className="rounded-lg bg-ok-suave p-3 text-sm text-ok">{state.message}</p>;
  return null;
}
