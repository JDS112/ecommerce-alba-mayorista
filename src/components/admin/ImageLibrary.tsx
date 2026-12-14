"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Images, LoaderCircle, Search, Upload, X } from "lucide-react";
import { listImageLibraryAction } from "@/app/admin/productos/actions";
import type { LibraryImage } from "@/lib/media";
import { inputClass } from "@/components/admin/ui";
import { MediaDetails, MediaTile, matches, uploadToLibrary } from "@/components/admin/media";

type Tab = "subir" | "biblioteca";

/**
 * Button that opens the media modal, WordPress style: "Subir archivos" and "Biblioteca" tabs, details of the last photo clicked on the side.
 * `multiple` picks several (products); otherwise it picks one (categories).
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
  const fileInput = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<LibraryImage[] | null>(null);
  const [tab, setTab] = useState<Tab>("biblioteca");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const open = async () => {
    setPicked([]);
    setQ("");
    setError("");
    setTab("biblioteca");
    dialog.current?.showModal();
    setImages(await listImageLibraryAction());
  };
  const close = () => dialog.current?.close();
  const finish = () => {
    if (picked.length) onPick(picked);
    close();
  };
  const toggle = (url: string) => setPicked((p) => (p.includes(url) ? p.filter((u) => u !== url) : multiple ? [...p, url] : [url]));

  async function upload(files: File[]) {
    setError("");
    if (!files.length) return;
    setUploading(files.length);
    const r = await uploadToLibrary(files);
    if (r.error) setError(r.error);
    setImages(await listImageLibraryAction());
    setUploading(0);
    // Like WordPress: what you just uploaded comes back selected in the library.
    setPicked((p) => (multiple ? [...p, ...r.urls] : r.urls.length ? r.urls.slice(-1) : p));
    setTab("biblioteca");
  }

  // Reload next time it opens, so photos uploaded meanwhile show up.
  useEffect(() => {
    const d = dialog.current;
    const reset = () => setImages(null);
    d?.addEventListener("close", reset);
    return () => d?.removeEventListener("close", reset);
  }, []);

  const shown = (images ?? []).filter((i) => !exclude.includes(i.url) && matches(i, q));
  const focus = images?.find((i) => i.url === picked.at(-1));

  return (
    <>
      <button type="button" onClick={open} className={className ?? "inline-flex items-center gap-1.5 rounded-md border border-borde bg-white px-3 py-2 text-sm font-medium transition-colors hover:border-tinta-2"}>
        <Images size={15} aria-hidden /> {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="libreria-titulo"
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto h-[min(90vh,52rem)] w-[min(72rem,calc(100vw-2rem))] overflow-hidden rounded-md bg-white p-0 text-tinta backdrop:bg-noche/60"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-start border-b border-linea">
            <div className="mr-auto px-5 pt-4">
              <h2 id="libreria-titulo" className="text-lg font-semibold">
                {multiple ? "Agregar fotos" : "Elegir foto"}
              </h2>
              <nav aria-label="Origen" className="mt-3 flex gap-6">
                {(
                  [
                    ["subir", "Subir archivos"],
                    ["biblioteca", "Biblioteca"],
                  ] as const
                ).map(([value, text]) => (
                  <button
                    key={value}
                    type="button"
                    aria-current={tab === value ? "true" : undefined}
                    onClick={() => setTab(value)}
                    className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors ${tab === value ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:text-tinta"}`}
                  >
                    {text}
                  </button>
                ))}
              </nav>
            </div>
            <button type="button" onClick={close} aria-label="Cerrar" className="border-l border-linea p-4 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={18} aria-hidden />
            </button>
          </header>

          {error && (
            <p role="alert" className="bg-error-suave px-5 py-2 text-sm text-error">
              {error}
            </p>
          )}

          {tab === "subir" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                upload([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
              }}
              className={`m-5 flex flex-1 flex-col items-center justify-center gap-3 border-2 border-dashed text-center transition-colors ${dragOver ? "border-hoja bg-niebla" : "border-borde"}`}
            >
              {uploading ? (
                <>
                  <LoaderCircle size={26} className="animate-spin text-tinta-2" aria-hidden />
                  <p className="text-sm">Subiendo {uploading === 1 ? "1 foto" : `${uploading} fotos`}…</p>
                </>
              ) : (
                <>
                  <p className="text-lg font-semibold">Soltá las fotos para subirlas</p>
                  <p className="text-sm text-tinta-2">o</p>
                  <button type="button" onClick={() => fileInput.current?.click()} className="inline-flex items-center gap-2 rounded-md border border-noche px-4 py-2 text-sm font-semibold hover:bg-niebla">
                    <Upload size={15} aria-hidden /> Seleccionar archivos
                  </button>
                  <p className="text-xs text-tinta-2">JPG, PNG o WEBP. Las pesadas se achican solas.</p>
                </>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={multiple}
                hidden
                onChange={(e) => {
                  upload([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 md:grid-cols-[1fr_18rem]">
              <div className="flex min-h-0 flex-col">
                <label className="relative mx-5 mt-4 block w-64 max-w-[calc(100%-2.5rem)] self-end">
                  <span className="sr-only">Buscar medios</span>
                  <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
                  <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar medios" className={`${inputClass} h-10 pl-9 text-sm`} />
                </label>
                <div className="min-h-0 flex-1 overflow-y-auto p-5">
                  {images === null ? (
                    <LoaderCircle size={22} aria-label="Cargando" className="mx-auto mt-16 animate-spin text-tinta-2" />
                  ) : shown.length === 0 ? (
                    <p className="mt-12 text-center text-sm text-tinta-2">{images.length === 0 ? "Todavía no hay fotos subidas." : "No se encontraron medios."}</p>
                  ) : (
                    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                      {shown.map((img) => (
                        <li key={img.url}>
                          <MediaTile img={img} selected={picked.includes(img.url)} onClick={() => toggle(img.url)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <aside aria-label="Detalles de la foto" className="hidden overflow-y-auto border-l border-linea bg-niebla/50 p-4 md:block">
                {focus ? (
                  <>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-tinta-2">Detalles de la foto</p>
                    <div className="relative mb-3 aspect-square w-32 bg-niebla">
                      <Image src={focus.url} alt="" fill sizes="128px" className="object-contain" />
                    </div>
                    <MediaDetails key={focus.url} img={focus} />
                  </>
                ) : (
                  <p className="text-sm text-tinta-2">Tocá una foto para ver sus detalles.</p>
                )}
              </aside>
            </div>
          )}

          <footer className="flex items-center justify-end gap-3 border-t border-linea px-5 py-3">
            <span className="mr-auto text-sm text-tinta-2">
              {picked.length ? (
                <>
                  {picked.length} {picked.length === 1 ? "elegida" : "elegidas"} ·{" "}
                  <button type="button" onClick={() => setPicked([])} className="text-error hover:underline">
                    Quitar selección
                  </button>
                </>
              ) : multiple ? (
                "Tocá las fotos que quieras sumar"
              ) : (
                "Tocá la foto que quieras usar"
              )}
            </span>
            <button
              type="button"
              disabled={!picked.length}
              onClick={finish}
              className="rounded-md bg-noche px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-tinta-2"
            >
              {multiple ? `Agregar${picked.length ? ` ${picked.length}` : ""}` : "Usar esta foto"}
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
