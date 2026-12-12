"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { ImagePlus, LoaderCircle, RotateCcw } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { shrinkImage } from "@/lib/shrink-image";
import { ImageLibrary } from "@/components/admin/ImageLibrary";
import { createCategoryUploadAction, setCategoryImageAction } from "./actions";

/**
 * Photo for a category card on the home page: upload one, or reuse a photo from a product in that category.
 * Without a chosen photo the store uses the newest product photo ("automática").
 */
export function CategoryImage({ id, name, image, auto, photos }: { id: string; name: string; image: string | null; auto: string | null; photos: string[] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const shown = image ?? auto;

  const save = (url: string | null) =>
    start(async () => {
      setError(null);
      const r = await setCategoryImageAction(id, url);
      if (r?.error) setError(r.error);
      else setOpen(false);
    });

  const upload = (picked: File | undefined) =>
    picked &&
    start(async () => {
      setError(null);
      const f = await shrinkImage(picked);
      const prep = await createCategoryUploadAction(id, { name: f.name, type: f.type, size: f.size });
      if (!prep.ok) return setError(prep.error);
      const { error: upErr } = await createBrowserSupabase().storage.from("products").uploadToSignedUrl(prep.path, prep.token, f, { contentType: f.type });
      if (upErr) return setError("No se pudo subir la foto.");
      const r = await setCategoryImageAction(id, prep.publicUrl);
      if (r?.error) setError(r.error);
      else setOpen(false);
    });

  return (
    <div className="flex-1">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`Cambiar foto de ${name}`}
          className="relative size-12 shrink-0 overflow-hidden rounded-md bg-niebla ring-hoja transition hover:ring-2"
        >
          {shown ? <Image src={shown} alt="" fill sizes="48px" className="object-cover" /> : <ImagePlus size={18} aria-hidden className="m-auto text-tinta-2" />}
        </button>
        <div className="min-w-0">
          <p className="font-medium">{name}</p>
          <p className="text-xs text-tinta-2">{image ? "Foto elegida" : shown ? "Foto automática (producto más nuevo)" : "Sin foto"}</p>
        </div>
      </div>

      {open && (
        <div className="mt-3 space-y-3 rounded-md border border-linea bg-niebla/60 p-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => file.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-noche px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-noche-2 disabled:opacity-50"
            >
              {pending ? <LoaderCircle size={14} className="animate-spin" aria-hidden /> : <ImagePlus size={14} aria-hidden />} Subir foto
            </button>
            {image && (
              <button
                type="button"
                disabled={pending}
                onClick={() => save(null)}
                className="inline-flex items-center gap-1.5 rounded-md border border-borde bg-white px-3 py-2 text-xs font-medium transition-colors hover:border-tinta-2 disabled:opacity-50"
              >
                <RotateCcw size={14} aria-hidden /> Usar la automática
              </button>
            )}
            <ImageLibrary label="Librería" onPick={([url]) => save(url)} className="inline-flex items-center gap-1.5 rounded-md border border-borde bg-white px-3 py-2 text-xs font-medium transition-colors hover:border-tinta-2" />
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </div>
          {photos.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs text-tinta-2">O elegí una foto de sus productos:</p>
              <ul className="grid grid-cols-5 gap-1.5">
                {photos.map((src) => (
                  <li key={src}>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => save(src)}
                      aria-label="Usar esta foto"
                      aria-pressed={src === image}
                      className={`relative block aspect-[3/4] w-full overflow-hidden rounded-sm border-2 transition-colors ${src === image ? "border-noche" : "border-transparent hover:border-tinta-2"}`}
                    >
                      <Image src={src} alt="" fill sizes="64px" className="object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-error">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
