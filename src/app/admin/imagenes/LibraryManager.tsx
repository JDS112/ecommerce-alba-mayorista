"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Search, Trash2, X } from "lucide-react";
import type { LibraryImage } from "@/lib/media";
import { inputClass } from "@/components/admin/ui";
import { Select } from "@/components/admin/Select";
import { MediaDetails, MediaTile, matches, month, monthLabel, uploadToLibrary } from "@/components/admin/media";
import { deleteImagesAction } from "./actions";

type Filter = "todas" | "en-uso" | "sin-usar";
const selectClass = "h-10 rounded-md border border-borde bg-white px-3 text-sm hover:border-tinta-2";

/** The media library screen, WordPress style: square grid, attachment details on click, bulk select to delete. */
export function LibraryManager({ images }: { images: LibraryImage[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("todas");
  const [when, setWhen] = useState("");
  const [q, setQ] = useState("");
  const [bulk, setBulk] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const details = useRef<HTMLDialogElement>(null);

  const unusedCount = images.filter((i) => i.usedBy.length === 0).length;
  const months = [...new Set(images.map((i) => month(i.createdAt)).filter(Boolean))];
  const shown = images
    .filter((i) => (filter === "en-uso" ? i.usedBy.length > 0 : filter === "sin-usar" ? i.usedBy.length === 0 : true))
    .filter((i) => !when || month(i.createdAt) === when)
    .filter((i) => matches(i, q));
  const openIndex = shown.findIndex((i) => i.url === openUrl);
  const open = openIndex >= 0 ? shown[openIndex] : null;

  useEffect(() => {
    if (openUrl && !details.current?.open) details.current?.showModal();
  }, [openUrl]);

  async function upload(picked: File[]) {
    setNote(null);
    if (!picked.length) return;
    setUploading(picked.length);
    const r = await uploadToLibrary(picked);
    setUploading(0);
    setNote(r.error ? { tone: "error", text: r.error } : { tone: "ok", text: `${r.urls.length === 1 ? "Foto subida" : `${r.urls.length} fotos subidas`}. Ya las podés elegir en productos y categorías.` });
    setFilter("todas");
    setWhen("");
    router.refresh();
  }

  const exitBulk = () => {
    setBulk(false);
    setSelected([]);
    setConfirming(false);
  };
  const removeSelected = () =>
    start(async () => {
      const r = await deleteImagesAction(selected);
      if ("error" in r) return setNote({ tone: "error", text: r.error });
      exitBulk();
      setNote({ tone: "ok", text: `Borradas: ${r.deleted}.${r.kept ? ` ${r.kept} se empezaron a usar y no se borraron.` : ""}` });
      router.refresh();
    });

  return (
    <div
      className="space-y-4"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        upload([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
      }}
    >
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-white px-4 py-3">
        {bulk ? (
          confirming ? (
            <>
              <span className="text-sm">
                ¿Borrar {selected.length} {selected.length === 1 ? "foto" : "fotos"} para siempre? <span className="text-tinta-2">No se puede deshacer.</span>
              </span>
              <button type="button" disabled={pending} onClick={removeSelected} className="inline-flex h-10 items-center gap-1.5 rounded-md bg-error px-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                <Trash2 size={15} aria-hidden /> {pending ? "Borrando…" : "Sí, borrar"}
              </button>
              <button type="button" autoFocus onClick={() => setConfirming(false)} className="h-10 rounded-md border border-borde px-3 text-sm font-medium hover:border-tinta-2">
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!selected.length}
                onClick={() => setConfirming(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-error px-3 text-sm font-semibold text-white hover:opacity-90 disabled:bg-dia disabled:text-tinta-2"
              >
                <Trash2 size={15} aria-hidden /> Borrar permanentemente{selected.length ? ` (${selected.length})` : ""}
              </button>
              <button type="button" onClick={exitBulk} className="h-10 rounded-md border border-borde px-3 text-sm font-medium hover:border-tinta-2">
                Cancelar
              </button>
              <span className="text-sm text-tinta-2">Solo se pueden marcar las fotos sin usar.</span>
            </>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading > 0}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-noche px-4 text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-tinta-2"
            >
              {uploading ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <ImagePlus size={16} aria-hidden />}
              {uploading ? `Subiendo ${uploading}…` : "Añadir nueva"}
            </button>
            <Select
              aria-label="Filtrar por uso"
              value={filter}
              onChange={(v) => setFilter(v as Filter)}
              className={selectClass}
              options={[
                { value: "todas", label: `Todas las fotos (${images.length})` },
                { value: "en-uso", label: `En uso (${images.length - unusedCount})` },
                { value: "sin-usar", label: `Sin usar (${unusedCount})` },
              ]}
            />
            <Select
              aria-label="Filtrar por fecha"
              value={when}
              onChange={setWhen}
              className={selectClass}
              options={[{ value: "", label: "Todas las fechas" }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))]}
            />
            <button type="button" onClick={() => setBulk(true)} disabled={!unusedCount} className="h-10 rounded-md border border-borde px-3 text-sm font-medium hover:border-tinta-2 disabled:opacity-50">
              Selección masiva
            </button>
          </>
        )}
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Buscar medios</span>
          <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar medios" className={`${inputClass} h-10 pl-9 text-sm`} />
        </label>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            upload([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      {note && (
        <p role={note.tone === "error" ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${note.tone === "error" ? "bg-error-suave text-error" : "bg-ok-suave text-ok"}`}>
          {note.text}
        </p>
      )}

      {dragOver && <p className="rounded-md border-2 border-dashed border-hoja bg-niebla py-6 text-center text-sm font-medium">Soltá las fotos para subirlas a la librería</p>}

      {shown.length === 0 ? (
        <p className="rounded-md bg-white px-4 py-12 text-center text-sm text-tinta-2">
          {images.length === 0 ? "Todavía no hay fotos. Subí las primeras o arrastralas acá." : "No se encontraron medios."}
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7 xl:grid-cols-9">
          {shown.map((img) => {
            const on = selected.includes(img.url);
            return (
              <li key={img.url}>
                <MediaTile
                  img={img}
                  selected={on}
                  disabled={bulk && img.usedBy.length > 0}
                  onClick={() => (bulk ? setSelected((s) => (on ? s.filter((u) => u !== img.url) : [...s, img.url])) : setOpenUrl(img.url))}
                />
              </li>
            );
          })}
        </ul>
      )}

      <dialog
        ref={details}
        aria-labelledby="detalles-titulo"
        onClose={() => setOpenUrl(null)}
        onClick={(e) => e.target === details.current && details.current.close()}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.key === "ArrowLeft" && openIndex > 0) setOpenUrl(shown[openIndex - 1].url);
          if (e.key === "ArrowRight" && openIndex < shown.length - 1) setOpenUrl(shown[openIndex + 1].url);
        }}
        className="m-auto h-[min(90vh,52rem)] w-[min(72rem,calc(100vw-2rem))] overflow-hidden rounded-md bg-white p-0 text-tinta backdrop:bg-noche/60"
      >
        {open && (
          <div className="flex h-full flex-col">
            <header className="flex items-center border-b border-linea">
              <h2 id="detalles-titulo" className="mr-auto px-5 text-lg font-semibold">
                Detalles de la foto
              </h2>
              <button type="button" aria-label="Foto anterior" disabled={openIndex === 0} onClick={() => setOpenUrl(shown[openIndex - 1].url)} className="border-l border-linea p-4 hover:bg-niebla disabled:opacity-30">
                <ChevronLeft size={18} aria-hidden />
              </button>
              <button type="button" aria-label="Foto siguiente" disabled={openIndex === shown.length - 1} onClick={() => setOpenUrl(shown[openIndex + 1].url)} className="border-l border-linea p-4 hover:bg-niebla disabled:opacity-30">
                <ChevronRight size={18} aria-hidden />
              </button>
              <button type="button" aria-label="Cerrar" onClick={() => details.current?.close()} className="border-l border-linea p-4 hover:bg-niebla">
                <X size={18} aria-hidden />
              </button>
            </header>
            <div className="grid min-h-0 flex-1 md:grid-cols-[1fr_20rem]">
              <div className="relative min-h-64 bg-niebla">
                <Image src={open.url} alt={open.usedBy[0] ? `Foto de ${open.usedBy[0].label}` : "Foto sin usar"} fill sizes="(max-width: 768px) 100vw, 52rem" className="object-contain p-4" />
              </div>
              <div className="overflow-y-auto border-t border-linea p-5 md:border-l md:border-t-0">
                <MediaDetails
                  key={open.url}
                  img={open}
                  onDeleted={() => {
                    details.current?.close();
                    setNote({ tone: "ok", text: "Foto borrada." });
                    router.refresh();
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
