import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/settings";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";
import { formatARS } from "@/lib/format";
import { OpenWhatsApp } from "./OpenWhatsApp";

export const metadata: Metadata = { title: "Pedido enviado" };

export default async function PedidoEnviado({ params }: PageProps<"/pedido-enviado/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Order id is an unguessable uuid handed only to the buyer who placed it.
  const { data: order } = await supabaseAdmin()
    .from("orders")
    .select("number, price_type, subtotal, delivery_method, notes, origin, contact_name, order_items(product_name, color, size, quantity, unit_price)")
    .eq("id", id)
    .eq("origin", "web")
    .maybeSingle();
  if (!order) notFound();
  const settings = await getSettings();
  const o = order as unknown as {
    number: number;
    price_type: "minorista" | "mayorista";
    subtotal: number;
    delivery_method: "retiro" | "envio";
    notes: string | null;
    contact_name: string | null;
    order_items: { product_name: string; color: string; size: string; quantity: number; unit_price: number }[];
  };
  const url = settings.whatsapp_number
    ? whatsappUrl(
        settings.whatsapp_number,
        buildOrderMessage({
          number: o.number,
          // What the buyer typed: the saved customer for that phone may be someone else.
          customerName: o.contact_name ?? "",
          priceType: o.price_type,
          items: o.order_items.map((i) => ({ productName: i.product_name, color: i.color, size: i.size, quantity: i.quantity, unitPrice: i.unit_price })),
          subtotal: o.subtotal,
          deliveryMethod: o.delivery_method,
          notes: o.notes,
        }),
      )
    : null;

  return (
    <div className="mx-auto max-w-lg space-y-6 rounded-md bg-niebla px-6 py-10 text-center">
      <Image src="/brand/alba-isotipo.svg" alt="" width={64} height={64} unoptimized className="mx-auto size-16" />
      <h1 className="text-2xl font-semibold">Pedido #{o.number} registrado</h1>
      <p className="text-tinta-2">
        Subtotal {formatARS(o.subtotal)} (precio {o.price_type}). Para confirmarlo y coordinar el pago, envianos el pedido por WhatsApp.
      </p>
      {url ? <OpenWhatsApp url={url} /> : <p className="text-sm text-error">La tienda todavía no configuró su WhatsApp. Te vamos a contactar.</p>}
    </div>
  );
}
