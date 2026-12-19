import { formatARS } from "./format";
import { formatDateTimeAR } from "./dates";
import { METHOD_LABEL } from "./ledger";

export type Receipt = {
  storeName: string;
  number: number;
  createdAt: string;
  branch: string | null;
  seller: string | null;
  customer: string | null;
  priceType: string;
  paymentMethod: string | null;
  items: { productName: string; color: string; size: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
};

/** The sale as plain text, for the WhatsApp message to the customer. */
export function receiptText(r: Receipt) {
  return [
    `*${r.storeName}* · Ticket #${r.number}`,
    `${formatDateTimeAR(r.createdAt)}${r.branch ? ` · ${r.branch}` : ""}`,
    "",
    ...r.items.map((i) => `${i.quantity} x ${i.productName} (${i.color}, ${i.size}): ${formatARS(i.quantity * i.unitPrice)}`),
    "",
    ...(r.discount || r.shipping ? [`Subtotal: ${formatARS(r.subtotal)}`] : []),
    ...(r.discount ? [`Descuento: -${formatARS(r.discount)}`] : []),
    ...(r.shipping ? [`Envío: ${formatARS(r.shipping)}`] : []),
    `*Total: ${formatARS(r.total)}*`,
    `Precio ${r.priceType}${r.paymentMethod ? ` · Pagado en ${(METHOD_LABEL[r.paymentMethod] ?? r.paymentMethod).toLowerCase()}` : ""}`,
    "",
    "¡Gracias por tu compra!",
  ].join("\n");
}

/** wa.me link: straight to the customer's chat when we have a phone, otherwise WhatsApp asks who to send it to. */
export const receiptWhatsappUrl = (phone: string | null, text: string) => `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
