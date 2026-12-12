"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Images, LoaderCircle, Search, X } from "lucide-react";
import { listImageLibraryAction } from "@/app/admin/productos/actions";
import type { LibraryImage } from "@/lib/media";
import { inputClass } from "@/components/admin/ui";

/**
 * Button that opens the image library: every photo already uploaded to the store.
 * `multiple` picks several (products); otherwise one click picks one (categories).
 */
export function ImageLibrary({
  multiple = false,
  exclude = [],
  onPick,
  label = "Elegir de la librería",
  className,
}: {
  multiple?: boolean;
  exclude?: string[];
  onPick: (urls: string[]) => void;
  label?: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [images, setImages] = useState<LibraryImage[] | null>(null);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const open = async () => {
    setPicked([]);
    setQ("");
    dialog.current?.showModal();
    setImages(await listImageLibraryAction());
  };
  const close = () => dialog.current?.close();
  const finish = (urls: string[]) => {
    if (urls.length) onPick(urls);
    close();
  };

  // Reload next time it opens, so photos uploaded meanwhile show up.
  useEffect(() => {
    const d = dialog.current;
    const reset = () => setImages(null);
    d?.addEventListener("close", reset);
    return () => d?.removeEventListener("close", reset);
  }, []);

  const needle = q.trim().toLowerCase();
  const shown = (images ?? []).filter((i) => !exclude.includes(i.url) && (!needle || i.usedBy.some((u) => u.label.toLowerCase().includes(needle))));

  return (
    <>
      <button type="button" onClick={open} className={className ?? "inline-flex items-center gap-1.5 rounded-md border border-borde bg-white px-3 py-2 text-sm font-medium transition-colors hover:border-tinta-2"}>
        <Images size={15} aria-hidden /> {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="libreria-titulo"
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto max-h-[85vh] w-[min(56rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-white p-0 text-tinta backdrop:bg-noche/50"
      >
        <div className="flex max-h-[85vh] flex-col">
          <header className="flex items-center gap-4 border-b border-linea px-5 py-4">
            <h2 id="libreria-titulo" className="mr-auto text-lg font-semibold">
              Librería de imágenes
            </h2>
            <label className="relative w-56 max-w-[45vw]">
              <span className="sr-only">Buscar por producto o categoría</span>
              <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por producto" className={`${inputClass} h-10 pl-9 text-sm`} />
            </label>
            <button type="button" onClick={close} aria-label="Cerrar" className="rounded-md p-1.5 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={18} aria-hidden />
            </button>
          </header>

          <div className="min-h-48 flex-1 overflow-y-auto p-5">
            {images === null ? (
              <LoaderCircle size={22} aria-label="Cargando" className="mx-auto mt-16 animate-spin text-tinta-2" />
            ) : shown.length === 0 ? (
              <p className="mt-12 text-center text-sm text-tinta-2">{images.length === 0 ? "Todavía no hay fotos subidas." : "Ninguna foto coincide."}</p>
            ) : (
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                {shown.map((img) => {
                  const on = picked.includes(img.url);
                  return (
                    <li key={img.url}>
                      <button
                        type="button"
                        aria-pressed={multiple ? on : undefined}
                        title={img.usedBy.map((u) => u.label).join(" · ") || "Sin usar"}
                        onClick={() => (multiple ? setPicked((p) => (on ? p.filter((u) => u !== img.url) : [...p, img.url])) : finish([img.url]))}
                        className={`group relative block aspect-[4/5] w-full overflow-hidden rounded-lg border-2 transition-colors ${on ? "border-noche" : "border-transparent hover:border-tinta-2"}`}
                      >
                        <Image src={img.url} alt={img.usedBy[0] ? `Foto de ${img.usedBy[0].label}` : "Foto sin usar"} fill sizes="180px" className="object-cover" />
                        {on && (
                          <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-sm bg-noche text-white">
                            <Check size={14} aria-hidden />
                          </span>
                        )}
                      </button>
                      <p className="mt-1 truncate text-xs text-tinta-2">{img.usedBy[0]?.label ?? "Sin usar"}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {multiple && (
            <footer className="flex items-center justify-end gap-3 border-t border-linea px-5 py-3">
              <span className="mr-auto text-sm text-tinta-2">{picked.length ? `${picked.length} elegidas` : "Tocá las fotos que quieras sumar"}</span>
              <button type="button" onClick={close} className="rounded-md border border-borde px-4 py-2 text-sm font-medium hover:border-tinta-2">
                Cancelar
              </button>
              <button
                type="button"
                disabled={!picked.length}
                onClick={() => finish(picked)}
                className="rounded-md bg-noche px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-tinta-2"
              >
                Agregar {picked.length || ""}
              </button>
            </footer>
          )}
        </div>
      </dialog>
    </>
  );
}
