import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { CartView } from "./CartView";

export const metadata: Metadata = { title: "Carrito" };

export default async function CarritoPage() {
  const settings = await getSettings();
  return <CartView wholesaleMinQty={settings.wholesale_min_qty} />;
}
