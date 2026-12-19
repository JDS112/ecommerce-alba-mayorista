import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { loadReceipt } from "@/lib/receipt-data";
import { receiptText, receiptWhatsappUrl } from "@/lib/receipt";
import { METHOD_LABEL } from "@/lib/ledger";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Ticket" };

export default async function TicketPage({ params, searchParams }: PageProps<"/admin/pedidos/[id]/ticket">) {
  await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const found = await loadReceipt({ id });
  if (!found) notFound();
  const { receipt: r, phone } = found;
  const fromPos = sp.desde === "pos";
  const row = "flex justify-between gap-4";

  return (
    <div className="mx-auto max-w-sm space-y-5 print:max-w-none print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={fromPos ? "/admin/pos" : `/admin/pedidos/${id}`} className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
          <ArrowLeft size={15} aria-hidden /> {fromPos ? "Nueva venta" : `Pedido #${r.number}`}
        </Link>
        <div className="flex gap-2">
          <a
            href={receiptWhatsappUrl(phone, receiptText(r))}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ok px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ok/90"
          >
            <MessageCircle size={16} aria-hidden /> WhatsApp
          </a>
          <PrintButton auto={sp.imprimir === "1"} />
        </div>
      </div>
      {!phone && (
        <p className="text-sm text-tinta-2 print:hidden">Esta venta no tiene un WhatsApp de cliente guardado: al enviarla vas a elegir el contacto.</p>
      )}

      {/* The receipt itself: sized for an 80 mm roll, and fine on A4 too. */}
      <article aria-label={`Ticket #${r.number}`} className="space-y-4 rounded-2xl bg-white p-6 text-sm text-tinta tabular-nums print:mx-auto print:w-[72mm] print:rounded-none print:p-0 print:text-[11px]">
        <header className="space-y-2 text-center">
          <Image src="/brand/alba-logotipo.svg" alt={r.storeName} width={120} height={61} unoptimized priority className="mx-auto h-auto w-28" />
          <p className="font-semibold">Ticket #{r.number}</p>
          <p className="text-tinta-2">
            {formatDateTimeAR(r.createdAt)}
            {r.branch && ` · ${r.branch}`}
          </p>
          {(r.seller || r.customer) && (
            <p className="text-tinta-2">
              {r.seller && `Atendió ${r.seller}`}
              {r.seller && r.customer && " · "}
              {r.customer && `Cliente ${r.customer}`}
            </p>
          )}
        </header>

        <ul className="space-y-2 border-y border-linea py-3">
          {r.items.map((i, n) => (
            <li key={n}>
              <div className={row}>
                <span className="font-medium">{i.productName}</span>
                <span>{formatARS(i.quantity * i.unitPrice)}</span>
              </div>
              <p className="text-tinta-2">
                {i.color} · {i.size} · {i.quantity} x {formatARS(i.unitPrice)}
              </p>
            </li>
          ))}
        </ul>

        <dl className="space-y-1">
          {(r.discount > 0 || r.shipping > 0) && (
            <div className={row}>
              <dt className="text-tinta-2">Subtotal</dt>
              <dd>{formatARS(r.subtotal)}</dd>
            </div>
          )}
          {r.discount > 0 && (
            <div className={row}>
              <dt className="text-tinta-2">Descuento</dt>
              <dd>-{formatARS(r.discount)}</dd>
            </div>
          )}
          {r.shipping > 0 && (
            <div className={row}>
              <dt className="text-tinta-2">Envío</dt>
              <dd>{formatARS(r.shipping)}</dd>
            </div>
          )}
          <div className={`${row} pt-1 text-lg font-bold print:text-sm`}>
            <dt>Total</dt>
            <dd>{formatARS(r.total)}</dd>
          </div>
          <div className={`${row} text-tinta-2`}>
            <dt>Precio {r.priceType}</dt>
            {r.paymentMethod && <dd>{METHOD_LABEL[r.paymentMethod] ?? r.paymentMethod}</dd>}
          </div>
        </dl>

        <p className="border-t border-linea pt-3 text-center text-tinta-2">¡Gracias por tu compra!</p>
      </article>
    </div>
  );
}
