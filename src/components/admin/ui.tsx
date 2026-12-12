import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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

export function StatusPill({ status }: { status: OrderStatus }) {
  const tone =
    status === "nuevo"
      ? "bg-flor-suave text-flor-tinta"
      : status === "cancelado"
        ? "bg-niebla text-apagado line-through"
        : status === "entregado"
          ? "bg-ok-suave text-ok"
          : "bg-niebla text-tinta-2";
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{STATUS_LABEL[status]}</span>;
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
