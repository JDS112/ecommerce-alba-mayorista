"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Copy, Trash2 } from "lucide-react";
import type { LibraryImage } from "@/lib/media";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { shrinkImage } from "@/lib/shrink-image";
import { createLibraryUploadsAction, deleteImagesAction } from "@/app/admin/imagenes/actions";

export const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const date = (iso: string) => (iso ? new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" }) : "");
export const month = (iso: string) => iso.slice(0, 7);
export const monthLabel = (ym: string) => new Date(`${ym}-15`).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
const fileName = (path: string) => path.split("/").pop() ?? path;

/** Search like WordPress: by file name and by the product or category that uses it. */
export const matches = (img: LibraryImage, q: string) => {
  const needle = q.trim().toLowerCase();
  return !needle || img.path.toLowerCase().includes(needle) || img.usedBy.some((u) => u.label.toLowerCase().includes(needle));
};

/** Shrinks and uploads photos into libreria/. Returns the public URLs that made it, plus an error if any failed. */
export async function uploadToLibrary(picked: File[]): Promise<{ urls: string[]; error?: string }> {
  const files = await Promise.all(picked.map(shrinkImage));
  const prep = await createLibraryUploadsAction(files.map((f) => ({ name: f.name, type: f.type, size: f.size })));
  if (!prep.ok) return { urls: [], error: prep.error };
  const storage = createBrowserSupabase().storage.from("products");
  const results = await Promise.all(prep.uploads.map((u, i) => storage.uploadToSignedUrl(u.path, u.token, files[i], { contentType: files[i].type })));
  const urls = prep.uploads.filter((_, i) => !results[i].error).map((u) => storage.getPublicUrl(u.path).data.publicUrl);
  const failed = files.length - urls.length;
  return { urls, error: failed ? `No se pudieron subir ${failed} de ${files.length} fotos.` : undefined };
}

/** Square thumbnail, like a WordPress media grid tile. */
export function MediaTile({ img, selected, disabled, onClick }: { img: LibraryImage; selected: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      title={img.usedBy.map((u) => u.label).join(" · ") || "Sin usar"}
      onClick={onClick}
      className={`relative block aspect-square w-full overflow-hidden bg-niebla outline-offset-2 transition-[opacity,box-shadow] disabled:cursor-not-allowed disabled:opacity-40 ${selected ? "shadow-[0_0_0_3px_var(--color-noche)]" : "hover:shadow-[0_0_0_3px_var(--color-borde)]"}`}
    >
      <Image src={img.url} alt={img.usedBy[0] ? `Foto de ${img.usedBy[0].label}` : "Foto sin usar"} fill sizes="180px" className="object-cover" />
      {img.usedBy.length === 0 && <span className="absolute bottom-1 left-1 rounded-sm bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-flor-texto">Sin usar</span>}
      {selected && (
        <span className="absolute right-0 top-0 flex size-6 items-center justify-center bg-noche text-white">
          <Check size={14} aria-hidden />
        </span>
      )}
    </button>
  );
}

/** The "Attachment details" block (render it with key={img.url} so its state resets per photo): file data, where it is used, copy URL and permanent delete. */
export function MediaDetails({ img, onDeleted }: { img: LibraryImage; onDeleted?: () => void }) {
  const [dims, setDims] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const probe = new window.Image();
    probe.onload = () => setDims(`${probe.naturalWidth} × ${probe.naturalHeight} px`);
    probe.src = img.url;
  }, [img.url]);

  const copy = async () => {
    await navigator.clipboard.writeText(img.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const remove = () =>
    start(async () => {
      const r = await deleteImagesAction([img.url]);
      if ("error" in r) return setError(r.error);
      if (!r.deleted) return setError("Se empezó a usar y no se borró.");
      onDeleted?.();
    });

  return (
    <div className="space-y-4 text-sm">
      <dl className="space-y-1 text-xs">
        <div className="break-all">
          <dt className="inline font-semibold">Archivo: </dt>
          <dd className="inline">{fileName(img.path)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Subido el: </dt>
          <dd className="inline">{date(img.createdAt)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Tamaño: </dt>
          <dd className="inline tabular-nums">{kb(img.size)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Dimensiones: </dt>
          <dd className="inline tabular-nums">{dims || "…"}</dd>
        </div>
      </dl>

      <div>
        <p className="mb-1 text-xs font-semibold">Se usa en</p>
        {img.usedBy.length === 0 ? (
          <p className="text-xs text-tinta-2">Ningún producto ni categoría.</p>
        ) : (
          <ul className="space-y-0.5 text-xs">
            {img.usedBy.map((u, i) => (
              <li key={i}>
                <Link href={u.href} className="font-medium text-hoja hover:underline">
                  {u.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label htmlFor={`url-${img.path}`} className="mb-1 block text-xs font-semibold">
          URL del archivo
        </label>
        <div className="flex gap-2">
          <input id={`url-${img.path}`} readOnly value={img.url} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-md border border-borde bg-niebla px-2 py-1.5 text-xs" />
          <button type="button" onClick={copy} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-borde px-2.5 py-1.5 text-xs font-medium hover:border-tinta-2">
            {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />} {copied ? "Copiada" : "Copiar URL"}
          </button>
        </div>
      </div>

      {onDeleted && (
        <div className="border-t border-linea pt-3 text-xs">
          {img.usedBy.length > 0 ? (
            <p className="text-tinta-2">Para borrarla, primero sacala de los productos o categorías que la usan.</p>
          ) : confirming ? (
            <p className="flex flex-wrap items-center gap-3">
              <span>¿Borrarla para siempre?</span>
              <button type="button" disabled={pending} onClick={remove} className="inline-flex items-center gap-1 rounded-md bg-error px-2.5 py-1 font-semibold text-white disabled:opacity-50">
                <Trash2 size={13} aria-hidden /> {pending ? "Borrando…" : "Sí, borrar"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="text-tinta-2 hover:text-tinta">
                Cancelar
              </button>
            </p>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="font-medium text-error hover:underline">
              Borrar permanentemente
            </button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
