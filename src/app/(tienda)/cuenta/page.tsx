import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, MessageCircle } from "lucide-react";
import { getUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatARS } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { whatsappUrl } from "@/lib/whatsapp";
import { repeatLines, type PastItem } from "@/lib/repeat-order";
import { AccountDetails } from "./AccountDetails";
import { RepeatOrder } from "./RepeatOrder";
import { buttonPrimary } from "@/components/store-ui";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Mi cuenta" };

type OrderRow = {
  id: string;
  number: number;
  status: OrderStatus;
  created_at: string;
  subtotal: number;
  shipping_cost: number;
  discount: number;
  total: number;
  price_type: string;
  order_items: ({ id: string; product_name: string; unit_price: number } & PastItem)[];
};

const TRACK: OrderStatus[] = ["nuevo", "confirmado", "pagado", "enviado", "entregado"];

function StatusTrack({ status }: { status: OrderStatus }) {
  if (status === "cancelado") return <p className="rounded-sm bg-error-suave px-3 py-2 text-sm font-medium text-error">Pedido cancelado</p>;
  const at = TRACK.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-x-1" aria-label={`Estado: ${STATUS_LABEL[status]}`}>
      {TRACK.map((s, i) => {
        const done = i <= at;
        return (
          <li key={s} aria-current={i === at ? "step" : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[5px] h-0.5 w-full ${i <= at ? "bg-hoja" : "bg-linea"}`} />}
            <span aria-hidden className={`relative size-3 rounded-full border-2 ${i === at ? "border-hoja bg-white" : done ? "border-hoja bg-hoja" : "border-borde bg-white"}`} />
            <span className={`text-[11px] leading-tight sm:text-xs ${i === at ? "font-semibold text-tinta" : done ? "text-hoja" : "text-tinta-2"}`}>{STATUS_LABEL[s]}</span>
          </li>
        );
      })}
    </ol>
  );
}

const ACTIVE: OrderStatus[] = ["nuevo", "confirmado", "pagado", "enviado"];

function OrderCard({ o, whatsapp }: { o: OrderRow; whatsapp: string }) {
  const units = o.order_items.reduce((n, i) => n + i.quantity, 0);
  const { lines, skipped } = repeatLines(o.order_items);
  const active = ACTIVE.includes(o.status);
  return (
    <article className="space-y-5 rounded-md border border-linea p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-semibold">Pedido #{o.number}</h3>
        <p className="text-sm text-tinta-2">{new Date(o.created_at).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</p>
      </header>
      <StatusTrack status={o.status} />
      <details className="group border-t border-linea pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
          <span className="text-sm">
            {units} {units === 1 ? "prenda" : "prendas"} · precio <span className={o.price_type === "mayorista" ? "font-medium text-flor-texto" : ""}>{o.price_type}</span>
            <span className="ml-2 text-hoja underline group-open:hidden">Ver detalle</span>
            <span className="ml-2 hidden text-hoja underline group-open:inline">Ocultar</span>
          </span>
          <span className="font-semibold tabular-nums">{formatARS(o.total)}</span>
        </summary>
        <ul className="mt-3 divide-y divide-linea text-sm">
          {o.order_items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 py-2">
              <span>
                {i.quantity} × {i.product_name} <span className="text-hoja">· {i.color} · {i.size}</span>
              </span>
              <span className="tabular-nums">{formatARS(i.quantity * i.unit_price)}</span>
            </li>
          ))}
          {o.discount > 0 && (
            <li className="flex justify-between gap-4 py-2 text-tinta-2">
              <span>Descuento</span>
              <span className="tabular-nums">−{formatARS(o.discount)}</span>
            </li>
          )}
          {o.shipping_cost > 0 && (
            <li className="flex justify-between gap-4 py-2 text-tinta-2">
              <span>Envío</span>
              <span className="tabular-nums">{formatARS(o.shipping_cost)}</span>
            </li>
          )}
        </ul>
      </details>
      <footer className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-linea pt-4">
        <RepeatOrder lines={lines} skipped={skipped} />
        {active && whatsapp && (
          <a href={whatsappUrl(whatsapp, `Hola! Consulto por mi pedido #${o.number}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-hoja hover:underline">
            <MessageCircle size={15} aria-hidden /> Consultar por WhatsApp
          </a>
        )}
      </footer>
    </article>
  );
}

export default async function CuentaPage() {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/cuenta");
  const supabase = await createServerSupabase();
  // RLS limits both queries to this user's own rows.
  const [{ data: customer }, { data }, settings] = await Promise.all([
    supabase.from("customers").select("name, phone, city").eq("auth_user_id", user.id).maybeSingle(),
    supabase
      .from("orders")
      .select(
        "id, number, status, created_at, subtotal, shipping_cost, discount, total, price_type, order_items(id, product_name, color, size, quantity, unit_price, variants(id, stock, products(id, name, slug, images, price_retail, price_wholesale, active)))",
      )
      .order("created_at", { ascending: false }),
    getSettings(),
  ]);
  const orders = (data ?? []) as unknown as OrderRow[];
  const current = orders.filter((o) => ACTIVE.includes(o.status));
  const past = orders.filter((o) => !ACTIVE.includes(o.status));
  const bought = orders.filter((o) => o.status !== "cancelado").reduce((n, o) => n + o.order_items.reduce((m, i) => m + i.quantity, 0), 0);
  const firstName = customer?.name?.split(" ")[0];

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-linea pb-6">
        <div>
          <h1 className="text-3xl sm:text-4xl">{firstName ? `Hola, ${firstName}` : "Mi cuenta"}</h1>
          <p className="mt-1 text-tinta-2">Tus pedidos y tus datos en Alba.</p>
        </div>
        {orders.length > 0 && (
          <dl className="flex gap-8 text-sm">
            <div>
              <dt className="text-tinta-2">Pedidos</dt>
              <dd className="text-2xl font-semibold tabular-nums">{orders.length}</dd>
            </div>
            <div>
              <dt className="text-tinta-2">Prendas compradas</dt>
              <dd className="text-2xl font-semibold tabular-nums">{bought}</dd>
            </div>
            {current.length > 0 && (
              <div>
                <dt className="text-tinta-2">En curso</dt>
                <dd className="text-2xl font-semibold tabular-nums text-hoja">{current.length}</dd>
              </div>
            )}
          </dl>
        )}
      </header>

      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_320px] md:gap-12">
        <div className="space-y-10">
          {orders.length === 0 ? (
            <div className="flex flex-col items-center rounded-md bg-niebla px-6 py-12 text-center">
              <Image src="/brand/alba-isotipo.svg" alt="" width={56} height={56} unoptimized className="size-14" />
              <h2 className="mt-4 text-xl">Todavía no hiciste pedidos</h2>
              <p className="mt-1 max-w-sm text-tinta-2">Llevando {settings.wholesale_min_qty} prendas o más, combinando productos, todo el pedido va a precio mayorista.</p>
              <Link href="/catalogo" className={`${buttonPrimary} mt-5`}>
                Ver catálogo
              </Link>
            </div>
          ) : (
            <>
              {current.length > 0 && (
                <section aria-labelledby="en-curso" className="space-y-4">
                  <h2 id="en-curso" className="text-xl">
                    En curso
                  </h2>
                  <ul className="space-y-4">
                    {current.map((o) => (
                      <li key={o.id}>
                        <OrderCard o={o} whatsapp={settings.whatsapp_number} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {past.length > 0 && (
                <section aria-labelledby="anteriores" className="space-y-4">
                  <h2 id="anteriores" className="text-xl">
                    {current.length > 0 ? "Pedidos anteriores" : "Mis pedidos"}
                  </h2>
                  <ul className="space-y-4">
                    {past.map((o) => (
                      <li key={o.id}>
                        <OrderCard o={o} whatsapp={settings.whatsapp_number} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <aside aria-labelledby="datos" className="space-y-5 rounded-md bg-niebla p-5 md:sticky md:top-24">
          <div>
            <h2 id="datos" className="text-xl">
              Mis datos
            </h2>
            {user.email && <p className="mt-1 break-all text-sm text-tinta-2">{user.email}</p>}
          </div>
          <AccountDetails details={{ name: customer?.name ?? "", phone: customer?.phone ?? "", city: customer?.city ?? "" }} />
          <form action={signOutAction} className="border-t border-borde/40 pt-4">
            <button className="inline-flex items-center gap-2 text-sm font-medium text-tinta-2 transition-colors hover:text-tinta">
              <LogOut size={16} aria-hidden /> Cerrar sesión
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
