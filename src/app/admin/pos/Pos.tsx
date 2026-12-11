"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { priceCart, type CartLine, type PriceType } from "@/lib/pricing";
import { formatARS } from "@/lib/format";
import { inputClass, primaryButton } from "@/components/admin/ui";
import { posSaleAction } from "./actions";

export type PosVariant = Omit<CartLine, "quantity"> & { sku: string | null; stock: number };
export type PosCustomer = { id: string; name: string; phone: string };

const PAYMENTS = [
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
  ["tarjeta", "Tarjeta"],
  ["otro", "Otro"],
] as const;

export function Pos({ variants, customers }: { variants: PosVariant[]; customers: PosCustomer[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [ticket, setTicket] = useState<(PosVariant & { quantity: number })[]>([]);
  const [priceType, setPriceType] = useState<PriceType>("minorista");
  const [payment, setPayment] = useState<(typeof PAYMENTS)[number][0]>("efectivo");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);
  // Ready to type at the counter without jumping the page on phones.
  useEffect(() => searchRef.current?.focus({ preventScroll: true }), []);

  const q = search.trim().toLowerCase();
  const matches = q
    ? variants
        .filter((v) => `${v.productName} ${v.color} ${v.size} ${v.sku ?? ""}`.toLowerCase().includes(q))
        .slice(0, 30)
    : [];
  const cq = customerQuery.trim().toLowerCase();
  const customerMatches = cq && !customerId ? customers.filter((c) => c.name.toLowerCase().includes(cq) || c.phone.includes(cq)).slice(0, 8) : [];
  // Manual price choice: threshold 0 forces wholesale, Infinity forces retail.
  const cart = priceCart(ticket, priceType === "mayorista" ? 0 : Infinity);

  function add(v: PosVariant) {
    setResult(null);
    setTicket((t) => {
      const found = t.find((l) => l.variantId === v.variantId);
      if (found) return t.map((l) => (l.variantId === v.variantId ? { ...l, quantity: Math.min(v.stock, l.quantity + 1) } : l));
      return [...t, { ...v, quantity: 1 }];
    });
  }

  function charge() {
    startTransition(async () => {
      const res = await posSaleAction({
        items: ticket.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        priceType,
        paymentMethod: payment,
        customerId,
        notes: notes || undefined,
      });
      if (!res.ok) {
        setResult({ ok: false, text: res.error });
        return;
      }
      setResult({ ok: true, text: `Venta #${res.number} registrada.` });
      setTicket([]);
      setCustomerId(undefined);
      setCustomerQuery("");
      setNotes("");
      router.refresh(); // reload stock numbers
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-3 rounded-2xl bg-white p-4">
        <input
          ref={searchRef}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto, color, talle o SKU"
          aria-label="Buscar prenda"
          className={inputClass}
        />
        <ul className="max-h-[60vh] divide-y divide-linea overflow-y-auto text-sm">
          {matches.map((v) => (
            <li key={v.variantId}>
              <button
                type="button"
                disabled={v.stock === 0}
                onClick={() => add(v)}
                className="flex w-full justify-between gap-2 px-2 py-2.5 text-left hover:bg-niebla disabled:text-apagado"
              >
                <span>
                  {v.productName} · {v.color} · {v.size}
                  {v.sku && <span className="ml-2 text-xs text-apagado">{v.sku}</span>}
                </span>
                <span className="whitespace-nowrap">{v.stock === 0 ? "Sin stock" : `Stock ${v.stock}`}</span>
              </button>
            </li>
          ))}
        </ul>
        {q && matches.length === 0 && <p className="px-2 py-6 text-sm text-tinta-2">No hay prendas que coincidan con “{search.trim()}”.</p>}
        {!q && (
          <p className="px-2 py-10 text-center text-sm text-tinta-2">
            Escribí el nombre, el color, el talle o el SKU.
            <br />
            Tocá una prenda para sumarla al ticket.
          </p>
        )}
      </section>

      <section className="space-y-4 rounded-2xl bg-white p-4">
        <div className="flex gap-2" role="radiogroup" aria-label="Tipo de precio">
          {(["minorista", "mayorista"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={priceType === t}
              onClick={() => setPriceType(t)}
              className={`flex-1 rounded-full border py-2 text-sm font-medium capitalize ${priceType === t ? "border-noche bg-noche text-white" : "border-linea"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <ul className="divide-y divide-linea text-sm">
          {cart.lines.map((l) => (
            <li key={l.variantId} className="flex items-center gap-2 py-2">
              <span className="flex-1">
                {l.productName} · {l.color} · {l.size}
              </span>
              <input
                type="number"
                min={1}
                max={l.stock}
                value={l.quantity}
                aria-label={`Cantidad ${l.productName} ${l.color} ${l.size}`}
                onChange={(e) => {
                  const qty = Math.max(1, Math.floor(Number(e.target.value) || 1));
                  setTicket((t) => t.map((x) => (x.variantId === l.variantId ? { ...x, quantity: Math.min(x.stock, qty) } : x)));
                }}
                className="w-16 rounded-md border border-linea px-2 py-1"
              />
              <span className="w-24 text-right">{formatARS(l.lineTotal)}</span>
              <button type="button" aria-label="Quitar" onClick={() => setTicket((t) => t.filter((x) => x.variantId !== l.variantId))} className="rounded p-1 text-apagado hover:text-error">
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {ticket.length === 0 && <p className="text-sm text-tinta-2">Buscá prendas para armar el ticket.</p>}

        <div className="flex justify-between border-t border-linea pt-3 text-lg font-semibold">
          <span>Total ({cart.totalQty})</span>
          <span>{formatARS(cart.subtotal)}</span>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Medio de pago</span>
          <select value={payment} onChange={(e) => setPayment(e.target.value as typeof payment)} className={inputClass}>
            {PAYMENTS.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <div className="relative">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Cliente (opcional)</span>
            <input
              value={customerQuery}
              onChange={(e) => {
                setCustomerQuery(e.target.value);
                setCustomerId(undefined);
              }}
              placeholder="Nombre o teléfono"
              className={inputClass}
            />
          </label>
          {customerMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-lg border border-linea bg-white text-sm shadow">
              {customerMatches.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerId(c.id);
                      setCustomerQuery(`${c.name} (${c.phone})`);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-niebla"
                  >
                    {c.name} · {c.phone}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Notas (opcional)</span>
          <input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
        </label>

        {result && (
          <p role={result.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm ${result.ok ? "bg-ok-suave text-ok" : "bg-error-suave text-error"}`}>
            {result.text}
          </p>
        )}
        <button type="button" disabled={pending || ticket.length === 0} onClick={charge} className={`${primaryButton} w-full py-3`}>
          {pending ? "Registrando…" : `Cobrar ${formatARS(cart.subtotal)}`}
        </button>
      </section>
    </div>
  );
}
