"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import { inputClass } from "@/components/admin/ui";

/** Search box that writes ?q= a beat after the last keystroke, keeping the other params. Same look as Productos and Stock. */
export function LiveSearch({ placeholder, label }: { placeholder: string; label: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(params.get("q") ?? "");

  useEffect(() => {
    if (text.trim() === (params.get("q") ?? "")) return; // already applied (also skips the mount run)
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      next.delete("p"); // a new search starts again at page 1
      if (text.trim()) next.set("q", text.trim());
      else next.delete("q");
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should retrigger
  }, [text]);

  return (
    <label role="search" className="relative block w-full max-w-md">
      <span className="sr-only">{label}</span>
      <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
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
  );
}
