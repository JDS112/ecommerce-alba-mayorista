"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { priceCart } from "@/lib/pricing";
import { formatARS } from "@/lib/format";
import { placeOrderAction } from "./actions";
import { WholesaleNotice } from "../carrito/CartView";

const input = "w-full rounded-lg border border-neutral-300 px-3 py-2 text-base";

type Props = { wholesaleMinQty: number; prefill: { name: string; phone: string; city: string }; loggedIn: boolean };

export function CheckoutForm({ wholesaleMinQty, prefill, loggedIn }: Props) {
  const { lines, ready, clear } = useCart();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!ready) return null;
  if (lines.length === 0) {
    return (
      <p className="py-16 text-center text-neutral-600">
        Tu carrito está vacío. <Link href="/catalogo" className="underline">Ver catálogo</Link>
      </p>
    );
  }
  const cart = priceCart(lines, wholesaleMinQty);

  function submit(form: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await placeOrderAction({
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        name: String(form.get("name") ?? ""),
        phone: String(form.get("phone") ?? ""),
        city: String(form.get("city") ?? ""),
        deliveryMethod: form.get("deliveryMethod") === "envio" ? "envio" : "retiro",
        notes: String(form.get("notes") ?? "") || undefined,
      });
      if (!res.ok) {
        setError(res.error); // cart is kept so the buyer can fix it
        return;
      }
      clear();
      router.push(`/pedido-enviado/${res.orderId}`);
    });
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Finalizar pedido</h1>
      <WholesaleNotice missing={cart.missingForWholesale} />
      <p className="flex justify-between">
        <span>
          {cart.totalQty} prendas · precio {cart.priceType}
        </span>
        <strong>{formatARS(cart.subtotal)}</strong>
      </p>
      <form action={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Nombre y apellido</span>
          <input name="name" required minLength={2} maxLength={80} defaultValue={prefill.name} autoComplete="name" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">WhatsApp (con código de área)</span>
          <input name="phone" required type="tel" inputMode="tel" defaultValue={prefill.phone} autoComplete="tel" placeholder="11 2345 6789" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Localidad / Provincia</span>
          <input name="city" required minLength={2} maxLength={80} defaultValue={prefill.city} autoComplete="address-level2" className={input} />
        </label>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Entrega</legend>
          <label className="mr-6 inline-flex items-center gap-2">
            <input type="radio" name="deliveryMethod" value="retiro" defaultChecked /> Retiro en el local
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="radio" name="deliveryMethod" value="envio" /> Envío
          </label>
        </fieldset>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Notas (opcional)</span>
          <textarea name="notes" maxLength={500} rows={3} className={input} />
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <button disabled={pending} className="w-full rounded-full bg-neutral-900 py-3 text-sm font-medium text-white disabled:bg-neutral-400">
          {pending ? "Enviando…" : "Confirmar y enviar por WhatsApp"}
        </button>
        {!loggedIn && (
          <p className="text-center text-sm text-neutral-500">
            ¿Querés guardar tu historial? <Link href="/registro?next=/checkout" className="underline">Creá una cuenta</Link> (opcional)
          </p>
        )}
      </form>
    </div>
  );
}
