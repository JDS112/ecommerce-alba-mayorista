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
import { PaymentForm, PaymentList } from "../../pagos/forms";
import { METHOD_LABEL } from "@/lib/ledger";
import { getBranches } from "@/lib/branches";
import { AssignBranches, type PendingLine } from "./AssignBranches";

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
  contact_name: string | null;
  contact_phone: string | null;
  contact_city: string | null;
  seller_id: string | null;
  branch_id: string | null;
  seller: { name: string } | null;
  customers: { id: string; name: string; phone: string; city: string | null; auth_user_id: string | null } | null;
  order_items: { id: string; product_name: string; color: string; size: string; quantity: number; unit_price: number; variant_id: string | null; branch_id: string | null }[];
  payments: { id: string; created_at: string; amount: number; method: string; note: string | null; user_id: string | null; admins: { name: string } | null }[];
};

export default async function PedidoPage({ params }: PageProps<"/admin/pedidos/[id]">) {
  const { role } = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabaseAdmin()
    .from("orders")
    .select("*, seller:admins(name), customers(id, name, phone, city, auth_user_id), order_items(id, product_name, color, size, quantity, unit_price, variant_id, branch_id), payments(id, created_at, amount, method, note, user_id, admins(name))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const o = data as unknown as Order;
  const sellerName = o.seller_id ? (await staffNames([{ user_id: o.seller_id, name: o.seller?.name ?? "" }])).get(o.seller_id) : null;
  const cancelled = o.status === "cancelado";
  const branches = await getBranches();
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const waiting = cancelled ? [] : o.order_items.filter((i) => !i.branch_id && i.variant_id);
  const { data: shelves } = waiting.length
    ? await supabaseAdmin().from("branch_stock").select("branch_id, variant_id, stock").in("variant_id", waiting.map((i) => i.variant_id!))
    : { data: [] };
  const pendingLines: PendingLine[] = waiting.map((i) => ({
    id: i.id,
    label: `${i.product_name} (${i.color}, ${i.size})`,
    quantity: i.quantity,
    shelves: branches
      .filter((b) => b.active)
      .map((b) => ({ id: b.id, name: b.name, stock: shelves?.find((s) => s.branch_id === b.id && s.variant_id === i.variant_id)?.stock ?? 0 })),
  }));
  const box = "space-y-3 rounded-2xl bg-white p-5";
  const payers = await staffNames([...new Map(o.payments.filter((p) => p.user_id).map((p) => [p.user_id!, { user_id: p.user_id!, name: p.admins?.name ?? "" }])).values()]);
  const payments = [...o.payments]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((p) => ({ ...p, by: p.user_id ? (payers.get(p.user_id) ?? null) : null }));
  const paid = o.payments.reduce((n, p) => n + p.amount, 0);
  const pending = o.total - paid;
  // What the buyer typed on this order; differs from the saved customer when a guest reused someone's number.
  const contactDiffers =
    !!o.contact_name &&
    (!o.customers || o.contact_name !== o.customers.name || o.contact_phone !== o.customers.phone || (o.contact_city ?? null) !== (o.customers.city ?? null));
  const writeTo = o.contact_phone ?? o.customers?.phone;
  const writeName = o.contact_name ?? o.customers?.name ?? "";

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/pedidos" className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
        <ArrowLeft size={15} aria-hidden /> Pedidos
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-bold tracking-tight">Pedido #{o.number}</h1>
        <span className="rounded-full bg-niebla px-3 py-1 text-sm">{STATUS_LABEL[o.status]}</span>
        <span className="text-sm text-tinta-2">
          {o.origin === "web" ? "Web" : `Local · ${(o.branch_id && branchName.get(o.branch_id)) ?? "sin sucursal"}`} · {formatDateTimeAR(o.created_at)}
        </span>
      </div>

      <section className={box}>
        <h2 className="font-semibold">Prendas · precio {o.price_type}</h2>
        <ul className="divide-y divide-linea text-sm">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex justify-between py-1.5">
              <span>
                {i.quantity} x {i.product_name} ({i.color}, {i.size}) · {formatARS(i.unit_price)}
                {o.origin === "web" && i.branch_id && <span className="text-tinta-2"> · sale de {branchName.get(i.branch_id)}</span>}
              </span>
              <span>{formatARS(i.quantity * i.unit_price)}</span>
            </li>
          ))}
        </ul>
        {pendingLines.length > 0 && <AssignBranches orderId={o.id} lines={pendingLines} />}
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
        {contactDiffers && (
          <p className="rounded-lg bg-flor-suave p-3 text-sm text-flor-tinta">
            Datos cargados en este pedido: <strong>{o.contact_name}</strong> · {o.contact_phone} · {o.contact_city ?? "—"}
            {o.customers && <span className="block text-xs">No coinciden con el cliente guardado: confirmá por WhatsApp quién hizo el pedido.</span>}
          </p>
        )}
        <p className="text-sm">
          Entrega: {o.delivery_method === "envio" ? "Envío" : o.delivery_method === "retiro" ? "Retiro en el local" : "—"}
          {o.payment_method && ` · Pago: ${METHOD_LABEL[o.payment_method] ?? o.payment_method}`}
          {o.origin === "local" && o.branch_id && ` · Sucursal: ${branchName.get(o.branch_id)}`}
          {sellerName && ` · Vendió: ${sellerName}`}
        </p>
        {o.notes && <p className="rounded-lg bg-niebla p-3 text-sm">Notas: {o.notes}</p>}
        {writeTo && (
          <a
            href={whatsappUrl(writeTo, `Hola ${writeName}, te escribimos por tu pedido #${o.number}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-full bg-ok px-4 py-2 text-sm font-medium text-white"
          >
            Escribir al cliente
          </a>
        )}
      </section>

      <section className={box} aria-labelledby="pagos">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pagos" className="font-semibold">Pagos</h2>
          <p className="text-sm tabular-nums">
            Pagado {formatARS(paid)} de {formatARS(o.total)}
            {!cancelled &&
              (pending > 0 ? (
                <strong className="ml-2 text-error">Falta {formatARS(pending)}</strong>
              ) : pending < 0 ? (
                <strong className="ml-2 text-ok">{formatARS(-pending)} a favor del cliente</strong>
              ) : (
                <strong className="ml-2 text-ok">Saldado</strong>
              ))}
          </p>
        </div>
        <PaymentList payments={payments} canDelete={role === "duena"} />
        {!cancelled && (
          <div className="border-t border-linea pt-3">
            <PaymentForm orderId={o.id} suggested={pending} />
          </div>
        )}
        {cancelled && paid > 0 && o.customers && <p className="text-sm text-tinta-2">El pedido está cancelado: lo pagado queda a favor del cliente en su cuenta corriente.</p>}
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
