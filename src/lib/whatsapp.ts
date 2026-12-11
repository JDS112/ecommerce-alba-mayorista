import { formatARS } from "./format";
import { normalizePhone } from "./phone";
import type { PriceType } from "./pricing";

export function buildOrderMessage(o: {
  number: number;
  customerName: string;
  priceType: PriceType;
  items: { productName: string; color: string; size: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  deliveryMethod: "retiro" | "envio";
  notes?: string | null;
}) {
  return [
    `Hola! Soy ${o.customerName}. Hice el pedido #${o.number} en la web:`,
    ...o.items.map((i) => `• ${i.quantity} x ${i.productName} (${i.color}, ${i.size}) – ${formatARS(i.unitPrice)}`),
    `Precio ${o.priceType}. Subtotal: ${formatARS(o.subtotal)}`,
    `Entrega: ${o.deliveryMethod === "retiro" ? "Retiro en el local" : "Envío"}`,
    ...(o.notes ? [`Notas: ${o.notes}`] : []),
  ].join("\n");
}

export const whatsappUrl = (storeNumber: string, text: string) =>
  `https://wa.me/${normalizePhone(storeNumber)}?text=${encodeURIComponent(text)}`;
