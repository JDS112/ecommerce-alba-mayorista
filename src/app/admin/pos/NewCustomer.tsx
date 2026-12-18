"use client";

import { useRef, useState, useTransition } from "react";
import { UserPlus, X } from "lucide-react";
import { inputClass } from "@/components/admin/ui";
import { createCustomerAction } from "./actions";
import type { PosCustomer } from "./Pos";

type Props = { query: string; onCreated: (c: PosCustomer, existed: boolean) => void };

/** "Nuevo cliente" button and its dialog. Whatever was typed in the search prefills the name or the phone. */
export function NewCustomer({ query, onCreated }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState<{ text: string; field?: "name" | "phone" }>();
  const [pending, startTransition] = useTransition();

  function open() {
    const q = query.trim();
    const looksLikePhone = /^[\d\s()+-]{6,}$/.test(q);
    setName(looksLikePhone ? "" : q);
    setPhone(looksLikePhone ? q : "");
    setCity("");
    setError(undefined);
    dialog.current?.showModal();
    // Jump to the first field still empty: a typed name leaves the phone to fill.
    (looksLikePhone || !q ? nameRef : phoneRef).current?.focus();
  }

  function save() {
    setError(undefined);
    startTransition(async () => {
      const res = await createCustomerAction({ name, phone, city });
      if (!res.ok) return setError({ text: res.error, field: res.field });
      onCreated(res.customer, res.existed);
      dialog.current?.close();
    });
  }

  const field = (id: "name" | "phone") => (error?.field === id ? { "aria-invalid": true, "aria-describedby": "nc-error" } : {});

  return (
    <>
      <button type="button" onClick={open} className="inline-flex items-center gap-1.5 text-sm font-medium text-hoja hover:text-tinta hover:underline">
        <UserPlus size={15} aria-hidden /> Nuevo cliente
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="nc-title"
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-tinta backdrop:bg-noche/50"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="space-y-4 p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="nc-title" className="text-lg font-semibold">Nuevo cliente</h2>
              <p className="mt-0.5 text-sm text-tinta-2">Queda elegido para esta venta.</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar" className="-mr-2 -mt-1 rounded-md p-2 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={18} aria-hidden />
            </button>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Nombre</span>
            <input ref={nameRef} required minLength={2} maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} aria-[invalid=true]:border-error`} {...field("name")} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Teléfono</span>
            <input
              ref={phoneRef}
              required
              type="tel"
              inputMode="tel"
              maxLength={30}
              autoComplete="off"
              placeholder="11 2345 6789"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`${inputClass} aria-[invalid=true]:border-error`}
              {...field("phone")}
            />
            <span className="mt-1 block text-xs text-tinta-2">Con característica, para escribirle por WhatsApp.</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Localidad <span className="font-normal text-tinta-2">(opcional)</span>
            </span>
            <input maxLength={80} autoComplete="off" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} />
          </label>

          {error && (
            <p id="nc-error" role="alert" className="rounded-md bg-error-suave px-3 py-2.5 text-sm text-error">
              {error.text}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => dialog.current?.close()} className="h-11 rounded-md border border-linea px-4 text-sm font-semibold hover:bg-niebla">
              Cancelar
            </button>
            <button type="submit" disabled={pending} className="h-11 rounded-md bg-noche px-5 text-sm font-semibold text-white hover:bg-noche-2 disabled:bg-dia disabled:text-apagado">
              {pending ? "Guardando…" : "Guardar y elegir"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
