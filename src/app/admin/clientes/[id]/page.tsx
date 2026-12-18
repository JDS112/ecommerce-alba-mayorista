import { requireStaff } from "@/lib/auth";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { formatDateTimeAR } from "@/lib/dates";
import { CustomerForm } from "./CustomerForm";
import { MergeCustomer } from "./MergeCustomer";
import { staffNames } from "@/lib/staff";
import { METHOD_LABEL, balanceOf, ledger } from "@/lib/ledger";
import { DeletePayment, PaymentForm } from "../../pagos/forms";

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  city: string | null;
  type: "minorista" | "mayorista";
  notes: string | null;
  auth_user_id: string | null;
  orders: { id: string; number: number; origin: string; status: OrderStatus; created_at: string; total: number }[];
  payments: { id: string; created_at: string; amount: number; method: string; note: string | null; order_id: string | null; user_id: string | null; admins: { name: string } | null }[];
};

export default async function ClientePage({ params }: PageProps<"/admin/clientes/[id]">) {
  const { role } = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabaseAdmin()
    .from("customers")
    .select("*, orders(id, number, origin, status, created_at, total), payments(id, created_at, amount, method, note, order_id, user_id, admins(name))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const c = data as unknown as Customer;
  // Same WhatsApp, another record: typically bought as a guest and later signed up.
  const { data: dupData } = await supabaseAdmin()
    .from("customers")
    .select("id, name, city, auth_user_id, created_at, orders(count)")
    .eq("phone", c.phone)
    .neq("id", c.id)
    .order("created_at");
  const dups = (dupData ?? []) as unknown as { id: string; name: string; city: string | null; auth_user_id: string | null; created_at: string; orders: { count: number }[] }[];
  const orders = [...c.orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const total = orders.filter((o) => o.status !== "cancelado").reduce((n, o) => n + o.total, 0);
  const box = "space-y-3 rounded-2xl bg-white p-5";
  const balance = balanceOf(c.orders, c.payments);
  const moves = ledger(c.orders, c.payments);
  const numberOf = new Map(c.orders.map((o) => [o.id, o.number]));
  const payers = await staffNames([...new Map(c.payments.filter((p) => p.user_id).map((p) => [p.user_id!, { user_id: p.user_id!, name: p.admins?.name ?? "" }])).values()]);
  const SHOWN = 40;

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/clientes" className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
        <ArrowLeft size={15} aria-hidden /> Clientes
      </Link>
      <h1 className="text-[28px] font-bold tracking-tight">{c.name}</h1>
      <section className={box}>
        <p className="text-sm">
          {c.phone} · {c.city ?? "—"}
          {c.email && ` · ${c.email}`} · {c.auth_user_id ? "Con cuenta" : "Invitado"}
        </p>
        <p className="text-sm">Total comprado: <strong>{formatARS(total)}</strong></p>
        {role === "duena" ? <CustomerForm id={c.id} type={c.type} notes={c.notes ?? ""} /> : c.notes && <p className="rounded-lg bg-niebla p-3 text-sm">Notas: {c.notes}</p>}
      </section>
      {dups.length > 0 && (
        <section className={`${box} border border-flor-suave`} aria-labelledby="duplicados">
          <h2 id="duplicados" className="font-semibold">Posible cliente repetido</h2>
          <p className="text-sm text-tinta-2">
            {dups.length === 1 ? "Hay otro registro" : `Hay ${dups.length} registros más`} con el mismo WhatsApp. Si es la misma persona, unilos para ver todo su historial y su saldo juntos.
            {role !== "duena" && " Solo la dueña puede unirlos."}
          </p>
          <ul className="divide-y divide-linea">
            {dups.map((d) => (
              <li key={d.id} className="space-y-2 py-3 text-sm">
                <p>
                  <Link href={`/admin/clientes/${d.id}`} className="font-medium underline">
                    {d.name}
                  </Link>
                  {" · "}
                  {d.city ?? "—"} · {d.auth_user_id ? "Con cuenta" : "Invitado"} · {d.orders[0]?.count ?? 0} pedidos · desde {formatDateTimeAR(d.created_at)}
                </p>
                {role === "duena" &&
                  (d.auth_user_id && c.auth_user_id ? (
                    <p className="text-tinta-2">Los dos tienen cuenta en la tienda: no se pueden unir.</p>
                  ) : (
                    <MergeCustomer fromId={d.id} intoId={c.id} fromName={d.name} />
                  ))}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={box} aria-labelledby="cuenta">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cuenta" className="font-semibold">Cuenta corriente</h2>
          <p className={`text-lg font-semibold tabular-nums ${balance > 0 ? "text-error" : "text-ok"}`}>
            {balance > 0 ? `Debe ${formatARS(balance)}` : balance < 0 ? `${formatARS(-balance)} a favor` : "Al día"}
          </p>
        </div>
        <PaymentForm customerId={c.id} suggested={balance} label="Registrar pago a cuenta" />
        <p className="text-xs text-tinta-2">Un pago a cuenta baja el saldo sin atarse a un pedido. Para pagar un pedido puntual, cargalo desde el pedido.</p>
        {moves.length > 0 && (
          <div className="overflow-x-auto border-t border-linea pt-3">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-tinta-2">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Fecha</th>
                  <th className="py-1.5 pr-3 font-medium">Movimiento</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Importe</th>
                  <th className="py-1.5 text-right font-medium">Saldo</th>
                  {role === "duena" && <th><span className="sr-only">Borrar</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {moves.slice(0, SHOWN).map((m) => (
                  <tr key={m.kind + (m.kind === "pedido" ? m.order.id : m.payment.id)}>
                    <td className="whitespace-nowrap py-2 pr-3 text-tinta-2">{formatDateTimeAR(m.at)}</td>
                    <td className="py-2 pr-3">
                      {m.kind === "pedido" ? (
                        <Link href={`/admin/pedidos/${m.order.id}`} className="underline">
                          Pedido #{m.order.number}
                        </Link>
                      ) : (
                        <>
                          Pago · {METHOD_LABEL[m.payment.method] ?? m.payment.method}
                          {m.payment.order_id && numberOf.get(m.payment.order_id) && ` · pedido #${numberOf.get(m.payment.order_id)}`}
                          {m.payment.note && <span className="text-tinta-2"> · {m.payment.note}</span>}
                          {m.payment.user_id && payers.get(m.payment.user_id) && <span className="block text-xs text-tinta-2">{payers.get(m.payment.user_id)}</span>}
                        </>
                      )}
                    </td>
                    <td className={`whitespace-nowrap py-2 pr-3 text-right tabular-nums ${m.kind === "pago" ? "text-ok" : ""}`}>
                      {m.kind === "pago" ? `−${formatARS(-m.amount)}` : formatARS(m.amount)}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right font-medium tabular-nums">{formatARS(m.balance)}</td>
                    {role === "duena" && <td className="pl-2">{m.kind === "pago" && <DeletePayment id={m.payment.id} amount={-m.amount} at={m.at} />}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {moves.length > SHOWN && <p className="pt-2 text-xs text-tinta-2">Se muestran los últimos {SHOWN} movimientos de {moves.length}.</p>}
          </div>
        )}
      </section>
      <section className={box}>
        <h2 className="font-semibold">Pedidos</h2>
        <ul className="divide-y divide-linea text-sm">
          {orders.map((o) => (
            <li key={o.id} className="flex flex-wrap justify-between gap-2 py-2">
              <Link href={`/admin/pedidos/${o.id}`} className="font-medium underline">
                #{o.number}
              </Link>
              <span className="text-tinta-2">{formatDateTimeAR(o.created_at)}</span>
              <span>{o.origin === "web" ? "Web" : "Local"}</span>
              <span>{STATUS_LABEL[o.status]}</span>
              <span>{formatARS(o.total)}</span>
            </li>
          ))}
        </ul>
        {orders.length === 0 && <p className="text-sm text-tinta-2">Sin pedidos.</p>}
      </section>
    </div>
  );
}
