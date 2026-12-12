"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { inputClass } from "@/components/admin/ui";

export type StockFilter = "todo" | "poco" | "agotado";

/** Live search plus Todo / Poco stock / Agotado tabs; both live in the URL so the server filters. */
export function StockFilters({ q, filter, counts, low }: { q: string; filter: StockFilter; counts: Record<StockFilter, number>; low: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(q);
  const first = useRef(true);

  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("bajo");
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => go({ q: text.trim() }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should retrigger
  }, [text]);

  const tabs: { value: StockFilter; label: string }[] = [
    { value: "todo", label: "Todo" },
    { value: "poco", label: `Poco stock (≤ ${low})` },
    { value: "agotado", label: "Agotado" },
  ];

  return (
    <div className="space-y-3" role="search">
      <label className="relative block max-w-md">
        <span className="sr-only">Buscar en stock</span>
        <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Buscar por producto, color o código"
          className={`${inputClass} h-11 pl-10 pr-10 [&::-webkit-search-cancel-button]:appearance-none`}
        />
        {pending ? (
          <LoaderCircle size={16} aria-label="Buscando" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-tinta-2" />
        ) : (
          text && (
            <button type="button" onClick={() => setText("")} aria-label="Borrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={16} aria-hidden />
            </button>
          )
        )}
      </label>
      <nav aria-label="Filtrar por stock" className="flex gap-6 border-b border-linea">
        {tabs.map((t) => {
          const active = t.value === filter;
          return (
            <button
              key={t.value}
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => go({ f: t.value === "todo" ? "" : t.value })}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-2.5 text-sm font-medium transition-colors ${active ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:text-tinta"}`}
            >
              {t.label}
              <span className={`tabular-nums ${t.value === "agotado" && counts.agotado > 0 ? "text-error" : t.value === "poco" && counts.poco > 0 ? "text-flor-texto" : "text-tinta-2"}`}>{counts[t.value]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
