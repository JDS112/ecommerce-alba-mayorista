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
};

export default async function ClientePage({ params }: PageProps<"/admin/clientes/[id]">) {
  const { role } = await requireStaff();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabaseAdmin()
    .from("customers")
    .select("*, orders(id, number, origin, status, created_at, total)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const c = data as unknown as Customer;
  const orders = [...c.orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const total = orders.filter((o) => o.status !== "cancelado").reduce((n, o) => n + o.total, 0);
  const box = "space-y-3 rounded-2xl bg-white p-5";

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
