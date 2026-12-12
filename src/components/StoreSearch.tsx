"use client";

import { useRef, useState } from "react";
import Form from "next/form";
import { Search, X } from "lucide-react";

const field =
  "w-full rounded-sm border border-borde bg-white py-2 pl-10 pr-3 text-base text-tinta placeholder:text-apagado transition-colors hover:border-tinta-2 focus:border-hoja md:text-sm";

function SearchForm({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  return (
    <Form action="/catalogo" role="search" className="relative w-full" onSubmit={onDone}>
      <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
      <input name="q" type="search" placeholder="Buscar vestidos, remeras…" aria-label="Buscar productos" autoFocus={autoFocus} className={field} />
    </Form>
  );
}

/** Always-on field from md up; on phones an icon that opens a full-width row under the bar. */
export function StoreSearch() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <>
      <div className="hidden max-w-md flex-1 md:block">
        <SearchForm />
      </div>
      <button
        type="button"
        ref={toggle}
        onClick={() => setOpen((o) => !o)}
        aria-controls="busqueda-movil"
        aria-expanded={open}
        aria-label={open ? "Cerrar búsqueda" : "Buscar"}
        className="inline-flex size-10 items-center justify-center rounded-sm text-tinta transition-colors hover:bg-niebla md:hidden"
      >
        {open ? <X size={20} aria-hidden /> : <Search size={20} aria-hidden />}
      </button>
      {open && (
        <div id="busqueda-movil" onKeyDown={(e) => e.key === "Escape" && close()} className="absolute inset-x-0 top-full border-b border-linea bg-white px-4 py-3 md:hidden">
          <SearchForm autoFocus onDone={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
