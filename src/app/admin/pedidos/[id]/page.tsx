import { requireStaff } from "@/lib/auth";
import { staffNames } from "@/lib/staff";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { whatsappUrl } from "@/lib/whatsapp";
import { CancelOrderButton, ShippingForm, StatusForm } from "./forms";

type Order = {
  id: string;
  number: number;
  origin: "web" | "local";
  status: OrderStatus;
  created_at: string;
  price_type: string;
  delivery_method: "retiro" | "envio" | null;
  payment_method: string | null;
  shipping_cost: number;
  subtotal: number;
  discount: number;
  total: number;
  notes: string | null;
  seller_id: string | null;
  seller: { name: string } | null;
  customers: { id: string; name: string; phone: string; city: string | null; auth_user_id: string | null } | null;
  order_items: { id: string; product_name: string; color: string; size: string; quantity: number; unit_price: number }[];
};

export default async function PedidoPage({ params }: PageProps<"/admin/pedidos/[id]">) {
  const { role } = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabaseAdmin()
    .from("orders")
    .select("*, seller:admins(name), customers(id, name, phone, city, auth_user_id), order_items(id, product_name, color, size, quantity, unit_price)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const o = data as unknown as Order;
  const sellerName = o.seller_id ? (await staffNames([{ user_id: o.seller_id, name: o.seller?.name ?? "" }])).get(o.seller_id) : null;
  const cancelled = o.status === "cancelado";
  const box = "space-y-3 rounded-2xl bg-white p-5";

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/pedidos" className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
        <ArrowLeft size={15} aria-hidden /> Pedidos
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-bold tracking-tight">Pedido #{o.number}</h1>
        <span className="rounded-full bg-niebla px-3 py-1 text-sm">{STATUS_LABEL[o.status]}</span>
        <span className="text-sm text-tinta-2">
          {o.origin === "web" ? "Web" : "Local"} · {formatDateTimeAR(o.created_at)}
        </span>
      </div>

      <section className={box}>
        <h2 className="font-semibold">Prendas · precio {o.price_type}</h2>
        <ul className="divide-y divide-linea text-sm">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex justify-between py-1.5">
              <span>
                {i.quantity} x {i.product_name} ({i.color}, {i.size}) · {formatARS(i.unit_price)}
              </span>
              <span>{formatARS(i.quantity * i.unit_price)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-linea pt-2 text-sm">
          <p className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatARS(o.subtotal)}</span>
          </p>
          {o.discount > 0 && (
            <p className="flex justify-between">
              <span>Descuento</span>
              <span>−{formatARS(o.discount)}</span>
            </p>
          )}
          <p className="flex justify-between">
            <span>Envío</span>
            <span>{formatARS(o.shipping_cost)}</span>
          </p>
          <p className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span>{formatARS(o.total)}</span>
          </p>
        </div>
      </section>

      <section className={box}>
        <h2 className="font-semibold">Cliente y entrega</h2>
        {o.customers ? (
          <div className="text-sm">
            <Link href={`/admin/clientes/${o.customers.id}`} className="font-medium underline">
              {o.customers.name}
            </Link>
            {o.customers.auth_user_id && <span className="ml-2 text-xs text-tinta-2">(con cuenta)</span>}
            <p>
              {o.customers.phone} · {o.customers.city ?? "—"}
            </p>
          </div>
        ) : (
          <p className="text-sm text-tinta-2">Sin cliente asociado.</p>
        )}
        <p className="text-sm">
          Entrega: {o.delivery_method === "envio" ? "Envío" : o.delivery_method === "retiro" ? "Retiro en el local" : "—"}
          {o.payment_method && ` · Pago: ${o.payment_method}`}
          {sellerName && ` · Vendió: ${sellerName}`}
        </p>
        {o.notes && <p className="rounded-lg bg-niebla p-3 text-sm">Notas: {o.notes}</p>}
        {o.customers && (
          <a
            href={whatsappUrl(o.customers.phone, `Hola ${o.customers.name}, te escribimos por tu pedido #${o.number}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-full bg-ok px-4 py-2 text-sm font-medium text-white"
          >
            Escribir al cliente
          </a>
        )}
      </section>

      {!cancelled && (
        <section className={box}>
          <h2 className="font-semibold">Gestión</h2>
          <StatusForm orderId={o.id} status={o.status} />
          <ShippingForm orderId={o.id} shippingCost={o.shipping_cost} />
          {role === "duena" && <CancelOrderButton orderId={o.id} number={o.number} />}
        </section>
      )}
    </div>
  );
}
