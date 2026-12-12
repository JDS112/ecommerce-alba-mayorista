"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import type { Filters } from "@/lib/product-filters";
import { inputClass } from "@/components/admin/ui";

const DEFAULTS: Filters = { q: "", categoria: "", estado: "todos", stock: "todos", orden: "nombre" };

type Chip<K extends "estado" | "stock"> = { value: Filters[K]; label: string; count: number; alert?: boolean; danger?: boolean };

type Props = {
  filters: Filters;
  shown: number;
  total: number;
  categories: { id: string; name: string }[];
  estados: Chip<"estado">[];
  stocks: Chip<"stock">[];
};

export function FilterBar({ filters, shown, total, categories, estados, stocks }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q);
  const first = useRef(true);

  const go = (patch: Partial<Filters>) => {
    const next = { ...filters, q, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && v !== DEFAULTS[k as keyof Filters]) params.set(k, v);
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Search as you type, a beat after the last keystroke.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => go({ q }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should retrigger
  }, [q]);

  const chip = (active: boolean, alert?: boolean, danger?: boolean) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-noche text-white" : danger ? "bg-white text-tinta hover:bg-error-suave" : alert ? "bg-white text-tinta hover:bg-flor-suave" : "bg-white text-tinta-2 hover:text-tinta"
    }`;
  const count = (n: number, active: boolean, alert?: boolean, danger?: boolean) => (
    <span className={`rounded-full px-1.5 text-xs font-bold leading-5 ${active ? "bg-noche-2 text-noche-texto" : danger && n > 0 ? "bg-error-suave text-error" : alert && n > 0 ? "bg-flor text-noche" : "bg-niebla text-tinta-2"}`}>{n}</span>
  );
  const dirty = JSON.stringify({ ...filters, q }) !== JSON.stringify(DEFAULTS);

  return (
    <div className="space-y-3" role="search">
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-64 flex-1">
          <span className="sr-only">Buscar productos</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, color o código"
            className={`${inputClass} h-11 pl-10 pr-10 [&::-webkit-search-cancel-button]:appearance-none`}
          />
          {pending ? (
            <LoaderCircle size={16} aria-label="Buscando" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-tinta-2" />
          ) : (
            q && (
              <button type="button" onClick={() => setQ("")} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-tinta-2 hover:bg-niebla hover:text-tinta">
                <X size={16} aria-hidden />
              </button>
            )
          )}
        </label>
        <select aria-label="Categoría" value={filters.categoria} onChange={(e) => go({ categoria: e.target.value })} className={`${inputClass} h-11 sm:!w-auto`}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="sin">Sin categoría</option>
        </select>
        <select aria-label="Ordenar" value={filters.orden} onChange={(e) => go({ orden: e.target.value as Filters["orden"] })} className={`${inputClass} h-11 sm:!w-auto`}>
          <option value="nombre">Nombre A–Z</option>
          <option value="recientes">Más nuevos</option>
          <option value="precio-asc">Precio: menor a mayor</option>
          <option value="precio-desc">Precio: mayor a menor</option>
          <option value="stock">Menos stock primero</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Estado">
          {estados.map((e) => {
            const on = filters.estado === e.value;
            return (
              <button key={e.value} type="button" aria-pressed={on} onClick={() => go({ estado: e.value })} className={chip(on)}>
                {e.label} {count(e.count, on)}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Stock">
          {stocks.map((s) => {
            const on = filters.stock === s.value;
            return (
              <button key={s.value} type="button" aria-pressed={on} onClick={() => go({ stock: s.value })} className={chip(on, s.alert, s.danger)}>
                {s.label} {count(s.count, on, s.alert, s.danger)}
              </button>
            );
          })}
        </div>
        {dirty && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              first.current = true;
              startTransition(() => router.replace(pathname, { scroll: false }));
            }}
            className="inline-flex items-center gap-1 text-sm text-tinta-2 underline hover:text-tinta"
          >
            <X size={14} aria-hidden /> Limpiar filtros
          </button>
        )}
        {shown !== total && (
          <p className="ml-auto text-sm text-tinta-2 tabular-nums" aria-live="polite">
            <strong className="font-semibold text-tinta">{shown}</strong> de {total} productos
          </p>
        )}
      </div>
    </div>
  );
}
