import { requireStaff } from "@/lib/auth";
import { staffNames } from "@/lib/staff";
import { MessageCircle, Receipt, Shirt } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { whatsappUrl } from "@/lib/whatsapp";
import { CancelOrderButton, ShippingForm, StatusForm } from "./forms";
import { PaymentForm, PaymentList } from "../../pagos/forms";
import { METHOD_LABEL } from "@/lib/ledger";
import { getBranches } from "@/lib/branches";
import { PageHeader, secondaryButton, StatusPill } from "@/components/admin/ui";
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
  order_items: { id: string; product_name: string; color: string; size: string; quantity: number; unit_price: number; variant_id: string | null; branch_id: string | null; variants: { product_id: string; products: { images: string[] } | null } | null }[];
  payments: { id: string; created_at: string; amount: number; method: string; note: string | null; user_id: string | null; admins: { name: string } | null }[];
};

export default async function PedidoPage({ params }: PageProps<"/admin/pedidos/[id]">) {
  const { role } = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabaseAdmin()
    .from("orders")
    .select("*, seller:admins(name), customers(id, name, phone, city, auth_user_id), order_items(id, product_name, color, size, quantity, unit_price, variant_id, branch_id, variants(product_id, products(images))), payments(id, created_at, amount, method, note, user_id, admins(name))")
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
  const units = o.order_items.reduce((n, i) => n + i.quantity, 0);
  const delivery = o.delivery_method === "envio" ? "Envío" : o.delivery_method === "retiro" ? "Retiro en el local" : null;
  const facts: [string, React.ReactNode][] = [
    ...(o.origin === "web" || delivery ? ([["Entrega", delivery ?? "—"]] as [string, React.ReactNode][]) : []),
    ["Pago elegido", o.payment_method ? (METHOD_LABEL[o.payment_method] ?? o.payment_method) : "—"],
    ...(o.origin === "local" ? ([["Sucursal", (o.branch_id && branchName.get(o.branch_id)) ?? "—"]] as [string, React.ReactNode][]) : []),
    ...(sellerName ? ([["Vendió", sellerName]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ href: "/admin/pedidos", label: "Pedidos" }}
        title={`Pedido #${o.number}`}
        sub={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusPill status={o.status} />
            <span>
              {o.origin === "web" ? "Pedido web" : `Venta en el local · ${(o.branch_id && branchName.get(o.branch_id)) ?? "sin sucursal"}`} · {formatDateTimeAR(o.created_at)}
            </span>
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2">
            {writeTo && (
              <a
                href={whatsappUrl(writeTo, `Hola ${writeName}, te escribimos por tu pedido #${o.number}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-ok px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ok/90"
              >
                <MessageCircle size={16} aria-hidden /> Escribir al cliente
              </a>
            )}
            <Link href={`/admin/pedidos/${o.id}/ticket`} className={secondaryButton}>
              <Receipt size={16} aria-hidden /> Ticket
            </Link>
          </div>
        }
      />

      {/* Phone: Estado first (the usual reason to open an order), then the rest. Desktop: Estado tops the right column. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        {!cancelled && (
          <section className={`${box} lg:col-start-2 lg:row-start-1`} aria-labelledby="estado">
            <h2 id="estado" className="font-semibold">Estado</h2>
            <StatusForm orderId={o.id} status={o.status} paid={pending <= 0} />
          </section>
        )}
        <div className="space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <section className={box} aria-labelledby="prendas">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="prendas" className="font-semibold">Prendas</h2>
              <p className="text-sm text-tinta-2">
                {units} {units === 1 ? "prenda" : "prendas"} · precio {o.price_type}
              </p>
            </div>
            <ul className="divide-y divide-linea text-sm">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <Thumb item={i} />
                  <span className="min-w-0 flex-1">
                    {i.variants ? (
                      <Link href={`/admin/productos/${i.variants.product_id}`} className="block font-medium hover:underline">
                        {i.product_name}
                      </Link>
                    ) : (
                      <span className="block font-medium">{i.product_name}</span>
                    )}
                    <span className="block text-tinta-2">
                      {i.color} · talle {i.size}
                      {o.origin === "web" && i.branch_id && ` · sale de ${branchName.get(i.branch_id)}`}
                    </span>
                    <span className="block tabular-nums text-tinta-2">
                      <strong className="font-semibold text-tinta">{i.quantity}</strong> × {formatARS(i.unit_price)}
                    </span>
                  </span>
                  <span className="self-start font-medium tabular-nums">{formatARS(i.quantity * i.unit_price)}</span>
                </li>
              ))}
            </ul>
            {pendingLines.length > 0 && <AssignBranches orderId={o.id} lines={pendingLines} />}
            <dl className="space-y-1 border-t border-linea pt-3 text-sm tabular-nums">
              <div className="flex justify-between text-tinta-2">
                <dt>Subtotal</dt>
                <dd>{formatARS(o.subtotal)}</dd>
              </div>
              {o.discount > 0 && (
                <div className="flex justify-between text-tinta-2">
                  <dt>Descuento</dt>
                  <dd>−{formatARS(o.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-tinta-2">
                <dt>Envío</dt>
                <dd>{o.shipping_cost ? formatARS(o.shipping_cost) : "Sin cargo"}</dd>
              </div>
              <div className="flex justify-between pt-1 text-lg font-semibold">
                <dt>Total</dt>
                <dd>{formatARS(o.total)}</dd>
              </div>
            </dl>
          </section>

          <section className={box} aria-labelledby="pagos">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="pagos" className="font-semibold">Pagos</h2>
              <p className="text-sm tabular-nums text-tinta-2">
                Pagado {formatARS(paid)} de {formatARS(o.total)}
                {!cancelled &&
                  (pending > 0 ? (
                    <strong className="ml-2 rounded-sm bg-flor-suave px-1.5 py-0.5 font-semibold text-flor-tinta">Sin cobrar</strong>
                  ) : (
                    <strong className="ml-2 font-semibold text-ok">Cobrado</strong>
                  ))}
              </p>
            </div>
            <PaymentList payments={payments} canDelete={role === "duena"} />
            {!cancelled && pending > 0 && (
              <div className="space-y-2 border-t border-linea pt-3">
                <p className="text-sm text-tinta-2">Se cobra el total en un solo pago. Sin cobrar no se puede enviar ni entregar.</p>
                <PaymentForm orderId={o.id} due={pending} />
              </div>
            )}
          </section>
        </div>

        <aside className={`space-y-5 lg:col-start-2 ${cancelled ? "lg:row-start-1" : "lg:row-start-2"}`}>
          <section className={box} aria-labelledby="cliente">
            <h2 id="cliente" className="font-semibold">Cliente</h2>
            {o.customers ? (
              <div className="text-sm">
                <Link href={`/admin/clientes/${o.customers.id}`} className="font-medium underline underline-offset-2">
                  {o.customers.name}
                </Link>
                {o.customers.auth_user_id && <span className="ml-2 text-xs text-tinta-2">con cuenta</span>}
                <p className="text-tinta-2 tabular-nums">{o.customers.phone}</p>
                {o.customers.city && <p className="text-tinta-2">{o.customers.city}</p>}
              </div>
            ) : (
              <p className="text-sm text-tinta-2">Sin cliente asociado.</p>
            )}
            {contactDiffers && (
              <p className="rounded-lg bg-flor-suave p-3 text-sm text-flor-tinta">
                Datos cargados en este pedido: <strong>{o.contact_name}</strong> · {o.contact_phone} · {o.contact_city ?? "—"}
                {o.customers && <span className="mt-1 block text-xs">No coinciden con el cliente guardado: confirmá por WhatsApp quién hizo el pedido.</span>}
              </p>
            )}
            <dl className="space-y-1.5 border-t border-linea pt-3 text-sm">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-tinta-2">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {o.notes && (
              <p className="rounded-lg bg-niebla p-3 text-sm">
                <span className="block text-xs font-medium text-tinta-2">Nota del pedido</span>
                {o.notes}
              </p>
            )}
            {/* Once charged, a new shipping cost would leave the customer owing: it is fixed before charging. */}
            {!cancelled && paid === 0 && (
              <div className="border-t border-linea pt-3">
                <ShippingForm orderId={o.id} shippingCost={o.shipping_cost} />
              </div>
            )}
          </section>

          {!cancelled && role === "duena" && <CancelOrderButton orderId={o.id} number={o.number} />}
        </aside>
      </div>
    </div>
  );
}

/** The product's first photo, portrait like the Productos list; a shirt icon when the product (or its photos) is gone. */
function Thumb({ item }: { item: Order["order_items"][number] }) {
  const src = item.variants?.products?.images[0];
  return (
    <span className="relative grid h-16 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-niebla text-apagado">
      {src ? <Image src={src} alt="" fill sizes="48px" className="object-cover" /> : <Shirt size={18} aria-hidden />}
    </span>
  );
}
