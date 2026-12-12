"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, LoaderCircle, Search, Trash2 } from "lucide-react";
import type { LibraryImage } from "@/lib/media";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { shrinkImage } from "@/lib/shrink-image";
import { inputClass } from "@/components/admin/ui";
import { createLibraryUploadsAction, deleteImagesAction } from "./actions";

type Filter = "todas" | "en-uso" | "sin-usar";

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const date = (iso: string) => (iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" }) : "");

/** The image library screen: browse every photo, see where it is used, upload new ones, delete the unused. */
export function LibraryManager({ images }: { images: LibraryImage[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("todas");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [pending, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const unused = images.filter((i) => i.usedBy.length === 0);
  const counts: Record<Filter, number> = { todas: images.length, "en-uso": images.length - unused.length, "sin-usar": unused.length };
  const needle = q.trim().toLowerCase();
  const shown = images
    .filter((i) => (filter === "en-uso" ? i.usedBy.length > 0 : filter === "sin-usar" ? i.usedBy.length === 0 : true))
    .filter((i) => !needle || i.usedBy.some((u) => u.label.toLowerCase().includes(needle)));

  async function upload(picked: File[]) {
    setNote(null);
    if (!picked.length) return;
    setUploading(picked.length);
    const files = await Promise.all(picked.map(shrinkImage));
    const prep = await createLibraryUploadsAction(files.map((f) => ({ name: f.name, type: f.type, size: f.size })));
    if (!prep.ok) {
      setUploading(0);
      return setNote({ tone: "error", text: prep.error });
    }
    const storage = createBrowserSupabase().storage.from("products");
    const results = await Promise.all(prep.uploads.map((u, i) => storage.uploadToSignedUrl(u.path, u.token, files[i], { contentType: files[i].type })));
    const failed = results.filter((r) => r.error).length;
    setUploading(0);
    setNote(failed ? { tone: "error", text: `No se pudieron subir ${failed} de ${files.length} fotos.` } : { tone: "ok", text: `${files.length === 1 ? "Foto subida" : `${files.length} fotos subidas`}. Ya las podés elegir en productos y categorías.` });
    setFilter("todas");
    router.refresh();
  }

  const remove = () =>
    start(async () => {
      const r = await deleteImagesAction(selected);
      setConfirming(false);
      if ("error" in r) return setNote({ tone: "error", text: r.error });
      setSelected([]);
      setNote({ tone: "ok", text: `Borradas: ${r.deleted}.${r.kept ? ` ${r.kept} se empezaron a usar y no se borraron.` : ""}` });
      router.refresh();
    });

  const tabs: { value: Filter; label: string }[] = [
    { value: "todas", label: "Todas" },
    { value: "en-uso", label: "En uso" },
    { value: "sin-usar", label: "Sin usar" },
  ];

  return (
    <div
      className="space-y-5"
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
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Buscar por producto o categoría</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por producto o categoría" className={`${inputClass} h-11 pl-10`} />
        </label>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={uploading > 0}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-noche px-4 text-sm font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-tinta-2"
        >
          {uploading ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <ImagePlus size={17} aria-hidden />}
          {uploading ? `Subiendo ${uploading}…` : "Subir fotos"}
        </button>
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

      <nav aria-label="Filtrar imágenes" className="flex gap-6 border-b border-linea">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-current={t.value === filter ? "true" : undefined}
            onClick={() => setFilter(t.value)}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 pb-2.5 text-sm font-medium transition-colors ${t.value === filter ? "border-noche text-tinta" : "border-transparent text-tinta-2 hover:text-tinta"}`}
          >
            {t.label} <span className={`tabular-nums ${t.value === "sin-usar" && counts["sin-usar"] > 0 ? "text-flor-texto" : "text-tinta-2"}`}>{counts[t.value]}</span>
          </button>
        ))}
      </nav>

      {note && (
        <p role={note.tone === "error" ? "alert" : "status"} className={`rounded-md px-4 py-3 text-sm ${note.tone === "error" ? "bg-error-suave text-error" : "bg-ok-suave text-ok"}`}>
          {note.text}
        </p>
      )}

      {unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-white px-4 py-3 text-sm">
          {selected.length === 0 ? (
            <>
              <span className="mr-auto text-tinta-2">Marcá las fotos sin usar que quieras borrar.</span>
              <button type="button" onClick={() => setSelected(unused.map((i) => i.url))} className="font-medium text-hoja hover:underline">
                Marcar las {unused.length} sin usar
              </button>
            </>
          ) : confirming ? (
            <>
              <span className="mr-auto">
                ¿Borrar {selected.length} {selected.length === 1 ? "foto" : "fotos"}? <span className="text-tinta-2">No se puede deshacer.</span>
              </span>
              <button type="button" autoFocus onClick={() => setConfirming(false)} className="rounded-md border border-borde px-3 py-1.5 font-medium hover:border-tinta-2">
                Cancelar
              </button>
              <button type="button" disabled={pending} onClick={remove} className="inline-flex items-center gap-1.5 rounded-md bg-error px-3 py-1.5 font-semibold text-white hover:opacity-90 disabled:opacity-50">
                <Trash2 size={14} aria-hidden /> {pending ? "Borrando…" : "Sí, borrar"}
              </button>
            </>
          ) : (
            <>
              <span className="mr-auto font-medium">{selected.length} marcadas</span>
              <button type="button" onClick={() => setSelected([])} className="text-tinta-2 hover:text-tinta">
                Desmarcar
              </button>
              <button type="button" onClick={() => setConfirming(true)} className="inline-flex items-center gap-1.5 rounded-md border border-error px-3 py-1.5 font-semibold text-error hover:bg-error-suave">
                <Trash2 size={14} aria-hidden /> Borrar {selected.length}
              </button>
            </>
          )}
        </div>
      )}

      {dragOver && <p className="rounded-md border-2 border-dashed border-hoja bg-niebla py-6 text-center text-sm font-medium">Soltá las fotos para subirlas a la librería</p>}

      {shown.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-12 text-center text-sm text-tinta-2">
          {images.length === 0 ? "Todavía no hay fotos. Subí las primeras o arrastralas acá." : filter === "sin-usar" ? "Todas las fotos están en uso." : "Ninguna foto coincide."}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((img) => {
            const free = img.usedBy.length === 0;
            const on = selected.includes(img.url);
            return (
              <li key={img.url} className={`overflow-hidden rounded-2xl bg-white ${on ? "outline-2 outline-noche" : ""}`}>
                <div className="relative aspect-[4/5] bg-niebla">
                  <Image src={img.url} alt={free ? "Foto sin usar" : `Foto de ${img.usedBy[0].label}`} fill sizes="(max-width: 640px) 50vw, 240px" className="object-cover" />
                  {free && (
                    <label className="absolute left-2 top-2 inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-white px-2 py-1 text-xs font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hoja">
                      <input type="checkbox" checked={on} onChange={() => setSelected((s) => (on ? s.filter((u) => u !== img.url) : [...s, img.url]))} className="sr-only" />
                      <span className={`flex size-4 items-center justify-center rounded-[3px] border ${on ? "border-noche bg-noche text-white" : "border-borde"}`} aria-hidden>
                        {on && <Check size={12} />}
                      </span>
                      Sin usar
                    </label>
                  )}
                </div>
                <div className="space-y-1 p-3 text-xs">
                  {free ? (
                    <p className="text-tinta-2">No la usa ningún producto ni categoría.</p>
                  ) : (
                    <ul className="space-y-0.5">
                      {img.usedBy.slice(0, 3).map((u, i) => (
                        <li key={i} className="truncate">
                          <Link href={u.href} className="font-medium hover:underline">
                            {u.label}
                          </Link>
                        </li>
                      ))}
                      {img.usedBy.length > 3 && <li className="text-tinta-2">y {img.usedBy.length - 3} más</li>}
                    </ul>
                  )}
                  <p className="tabular-nums text-tinta-2">
                    {kb(img.size)} · {date(img.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
