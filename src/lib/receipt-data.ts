import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { getSettings } from "./settings";
import { getBranches } from "./branches";
import { staffNames } from "./staff";
import { normalizePhone, isValidPhone } from "./phone";
import type { Receipt } from "./receipt";

type Row = {
  id: string;
  number: number;
  created_at: string;
  branch_id: string | null;
  seller_id: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  price_type: string;
  payment_method: string | null;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  seller: { name: string | null } | null;
  customers: { name: string; phone: string } | null;
  order_items: { product_name: string; color: string; size: string; quantity: number; unit_price: number }[];
};

/** Everything a printed or WhatsApp ticket shows, plus the customer's WhatsApp if there is a valid one. */
export async function loadReceipt(match: { id: string } | { number: number }): Promise<{ id: string; receipt: Receipt; phone: string | null } | null> {
  const q = supabaseAdmin()
    .from("orders")
    .select("*, seller:admins(name), customers(name, phone), order_items(product_name, color, size, quantity, unit_price)");
  const { data } = await ("id" in match ? q.eq("id", match.id) : q.eq("number", match.number)).maybeSingle();
  if (!data) return null;
  const o = data as unknown as Row;
  const [settings, branches, sellers] = await Promise.all([
    getSettings(),
    getBranches(),
    o.seller_id ? staffNames([{ user_id: o.seller_id, name: o.seller?.name ?? null }]) : Promise.resolve(new Map<string, string>()),
  ]);
  const rawPhone = o.customers?.phone ?? o.contact_phone ?? "";
  return {
    id: o.id,
    phone: rawPhone && isValidPhone(rawPhone) ? normalizePhone(rawPhone) : null,
    receipt: {
      storeName: settings.store_name,
      number: o.number,
      createdAt: o.created_at,
      branch: branches.find((b) => b.id === o.branch_id)?.name ?? null,
      seller: (o.seller_id && sellers.get(o.seller_id)) || null,
      customer: o.contact_name ?? o.customers?.name ?? null,
      priceType: o.price_type,
      paymentMethod: o.payment_method,
      items: o.order_items.map((i) => ({ productName: i.product_name, color: i.color, size: i.size, quantity: i.quantity, unitPrice: i.unit_price })),
      subtotal: o.subtotal,
      discount: o.discount ?? 0,
      shipping: o.shipping_cost ?? 0,
      total: o.total,
    },
  };
}
