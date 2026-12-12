"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Eye, EyeOff, ExternalLink, LoaderCircle, Pencil, Star, Trash2 } from "lucide-react";
import { deleteProductAction, setProductFlagAction, type ActionState } from "./actions";

type Props = { id: string; slug: string; name: string; active: boolean; featured: boolean };

const iconButton =
  "inline-flex size-9 items-center justify-center rounded-full text-tinta-2 transition-colors hover:bg-niebla hover:text-tinta disabled:opacity-40";

export function RowActions({ id, slug, name, active, featured }: Props) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const trashRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  const run = (action: () => Promise<ActionState>) =>
    startTransition(async () => {
      setError(undefined);
      const res = await action();
      setConfirming(false);
      if (res?.error) setError(res.error);
    });

  const cancel = () => {
    setConfirming(false);
    trashRef.current?.focus();
  };

  if (confirming) {
    return (
      <div className="flex items-center justify-end gap-2" onKeyDown={(e) => e.key === "Escape" && cancel()}>
        <span className="text-xs text-tinta-2">¿Eliminar?</span>
        <button ref={cancelRef} type="button" onClick={cancel} className="rounded-full px-3 py-1.5 text-xs font-semibold text-tinta-2 hover:bg-niebla hover:text-tinta">
          Cancelar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => deleteProductAction(id))}
          className="inline-flex items-center gap-1 rounded-full bg-error px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {pending && <LoaderCircle size={12} className="animate-spin" aria-hidden />} Eliminar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center justify-end">
        <button
          type="button"
          disabled={pending}
          aria-pressed={featured}
          aria-label={featured ? `Quitar ${name} de destacados` : `Destacar ${name}`}
          title={featured ? "Quitar de destacados" : "Destacar en la tienda"}
          onClick={() => run(() => setProductFlagAction(id, "featured", !featured))}
          className={iconButton}
        >
          <Star size={17} aria-hidden className={featured ? "fill-hoja text-hoja" : ""} />
        </button>
        <button
          type="button"
          disabled={pending}
          aria-pressed={!active}
          aria-label={active ? `Ocultar ${name} de la tienda` : `Mostrar ${name} en la tienda`}
          title={active ? "Ocultar de la tienda" : "Mostrar en la tienda"}
          onClick={() => run(() => setProductFlagAction(id, "active", !active))}
          className={iconButton}
        >
          {active ? <Eye size={17} aria-hidden /> : <EyeOff size={17} aria-hidden className="text-apagado" />}
        </button>
        {active ? (
          <a href={`/producto/${slug}`} target="_blank" rel="noopener" aria-label={`Ver ${name} en la tienda`} title="Ver en la tienda" className={iconButton}>
            <ExternalLink size={17} aria-hidden />
          </a>
        ) : (
          <span className="size-9" aria-hidden />
        )}
        <Link href={`/admin/productos/${id}`} aria-label={`Editar ${name}`} title="Editar" className={iconButton}>
          <Pencil size={17} aria-hidden />
        </Link>
        <button
          ref={trashRef}
          type="button"
          disabled={pending}
          aria-label={`Eliminar ${name}`}
          title="Eliminar"
          onClick={() => setConfirming(true)}
          className={`${iconButton} hover:!bg-error-suave hover:!text-error`}
        >
          {pending ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <Trash2 size={17} aria-hidden />}
        </button>
      </div>
      {error && (
        <p role="alert" className="max-w-56 text-right text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
