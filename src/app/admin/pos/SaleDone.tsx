"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, MessageCircle, Printer, X } from "lucide-react";
import { formatARS } from "@/lib/format";

export type DoneSale = { number: number; total: number; detail: string; ticket: { id: string; whatsapp: string } | null };

/** Shown right after Cobrar: print the ticket, send it by WhatsApp, open the sale, or close for the next one. */
export function SaleDone({ sale, onClose }: { sale: DoneSale | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (sale && !dialog.current?.open) dialog.current?.showModal();
  }, [sale]);

  const action = "flex h-12 w-full items-center justify-center gap-2 rounded-md font-semibold transition-colors";

  return (
    <dialog
      ref={dialog}
      aria-labelledby="sale-done-title"
      onClose={onClose}
      // A tap on the dimmed backdrop also closes it.
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-tinta backdrop:bg-noche/50"
    >
      {sale && (
        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-ok-suave text-ok">
              <Check size={20} aria-hidden />
            </span>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar" className="-mr-2 -mt-1 rounded-md p-2 text-tinta-2 hover:bg-niebla hover:text-tinta">
              <X size={18} aria-hidden />
            </button>
          </div>
          <div>
            <h2 id="sale-done-title" className="text-lg font-semibold">
              Venta #{sale.number} registrada
            </h2>
            <p className="mt-1 text-3xl font-bold tabular-nums">{formatARS(sale.total)}</p>
            <p className="mt-1 text-sm text-tinta-2">{sale.detail}</p>
          </div>

          {sale.ticket ? (
            <div className="space-y-2">
              <Link autoFocus href={`/admin/pedidos/${sale.ticket.id}/ticket?desde=pos&imprimir=1`} className={`${action} bg-noche text-white hover:bg-noche-2`}>
                <Printer size={17} aria-hidden /> Imprimir ticket
              </Link>
              <a href={sale.ticket.whatsapp} target="_blank" rel="noopener noreferrer" className={`${action} bg-ok text-white hover:bg-ok/90`}>
                <MessageCircle size={17} aria-hidden /> Enviar por WhatsApp
              </a>
              <Link href={`/admin/pedidos/${sale.ticket.id}`} className={`${action} border border-linea bg-white text-tinta hover:bg-niebla`}>
                <ArrowUpRight size={17} aria-hidden /> Ir a la venta
              </Link>
            </div>
          ) : (
            <p className="rounded-md bg-niebla p-3 text-sm text-tinta-2">No se pudo armar el ticket. La venta quedó guardada: buscala en Pedidos.</p>
          )}

          <button type="button" onClick={() => dialog.current?.close()} className="w-full text-center text-sm font-medium text-tinta-2 underline hover:text-tinta">
            Nueva venta
          </button>
        </div>
      )}
    </dialog>
  );
}
