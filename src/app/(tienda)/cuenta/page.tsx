import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatARS } from "@/lib/format";
import { ProfileForm } from "@/components/AuthForms";
import { STATUS_LABEL } from "@/lib/orders";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Mi cuenta" };

type OrderRow = {
  id: string;
  number: number;
  status: keyof typeof STATUS_LABEL;
  created_at: string;
  subtotal: number;
  shipping_cost: number;
  price_type: string;
  order_items: { id: string; product_name: string; color: string; size: string; quantity: number; unit_price: number }[];
};

export default async function CuentaPage() {
  const user = await getUser();
  if (!user) redirect("/ingresar?next=/cuenta");
  const supabase = await createServerSupabase();
  // RLS limits both queries to this user's own rows.
  const [{ data: customer }, { data: orders }] = await Promise.all([
    supabase.from("customers").select("name, phone, city").eq("auth_user_id", user.id).maybeSingle(),
    supabase
      .from("orders")
      .select("id, number, status, created_at, subtotal, shipping_cost, price_type, order_items(id, product_name, color, size, quantity, unit_price)")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Mi cuenta</h1>
        <form action={signOutAction}>
          <button className="text-sm underline">Cerrar sesión</button>
        </form>
      </div>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Mis pedidos</h2>
        {!orders?.length && <p className="text-neutral-600">Todavía no hiciste pedidos con tu cuenta.</p>}
        <ul className="space-y-3">
          {(orders as OrderRow[] | null)?.map((o) => (
            <li key={o.id}>
              <details className="rounded-lg border border-neutral-200 p-4">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-medium">#{o.number}</span>
                  <span className="text-sm text-neutral-500">{new Date(o.created_at).toLocaleDateString("es-AR")}</span>
                  <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">{STATUS_LABEL[o.status]}</span>
                  <span className="ml-auto font-medium">{formatARS(o.subtotal + o.shipping_cost)}</span>
                </summary>
                <ul className="mt-3 space-y-1 text-sm">
                  {o.order_items.map((i) => (
                    <li key={i.id} className="flex justify-between">
                      <span>
                        {i.quantity} x {i.product_name} ({i.color}, {i.size})
                      </span>
                      <span>{formatARS(i.quantity * i.unit_price)}</span>
                    </li>
                  ))}
                  <li className="flex justify-between text-neutral-500">
                    <span>Precio {o.price_type}{o.shipping_cost > 0 && " · envío"}</span>
                    <span>{o.shipping_cost > 0 && formatARS(o.shipping_cost)}</span>
                  </li>
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <section className="max-w-sm">
        <h2 className="mb-3 text-lg font-semibold">Mis datos</h2>
        <ProfileForm defaults={{ name: customer?.name ?? "", phone: customer?.phone ?? "", city: customer?.city ?? "" }} />
      </section>
    </div>
  );
}
