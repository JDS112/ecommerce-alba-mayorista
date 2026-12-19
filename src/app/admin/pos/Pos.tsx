"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ImageOff, Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { discountAmount, priceCart, type CartLine, type DiscountKind, type PriceType } from "@/lib/pricing";
import { sortSizes } from "@/lib/sizes";
import { formatARS } from "@/lib/format";
import { inputClass } from "@/components/admin/ui";
import { posSaleAction } from "./actions";
import { NewCustomer } from "./NewCustomer";
import { SaleDone, type DoneSale } from "./SaleDone";
import { PosTransfer } from "./PosTransfer";

export type PosVariant = Omit<CartLine, "quantity"> & { sku: string | null; stock: number; elsewhere: { branchId: string; branch: string; stock: number }[] };
export type PosCustomer = { id: string; name: string; phone: string };

type Product = { id: string; name: string; image: string | null; priceRetail: number; priceWholesale: number; stock: number; elsewhere: string[]; variants: PosVariant[] };

/** "Galería" for one branch, "2 sucursales" for more: short enough for a size cell. */
const whereElse = (names: string[]) => (names.length === 1 ? names[0] : `${names.length} sucursales`);
type Line = PosVariant & { quantity: number };

const PAYMENTS = [
  ["efectivo", "Efectivo"],
  ["transferencia", "Transferencia"],
] as const;

const segment = (on: boolean) =>
  `flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${on ? "bg-noche text-white" : "text-tinta-2 hover:bg-niebla hover:text-tinta"}`;

/** One entry per product, variants inside; the search shows products, the variants open on tap. */
function groupProducts(variants: PosVariant[]): Product[] {
  const map = new Map<string, Product>();
  for (const v of variants) {
    const p = map.get(v.productId) ?? { id: v.productId, name: v.productName, image: v.image, priceRetail: v.priceRetail, priceWholesale: v.priceWholesale, stock: 0, elsewhere: [], variants: [] };
    p.stock += v.stock;
    for (const o of v.elsewhere) if (!p.elsewhere.includes(o.branch)) p.elsewhere.push(o.branch);
    p.variants.push(v);
    map.set(v.productId, p);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function Pos({
  variants,
  customers,
  lowStock,
  wholesaleMin,
  branchName,
  sellerName,
}: {
  variants: PosVariant[];
  customers: PosCustomer[];
  lowStock: number;
  /** Configuración's "Mínimo de prendas para precio mayorista": from this many items the ticket goes wholesale on its own. */
  wholesaleMin: number;
  branchName: string;
  sellerName: string;
}) {
  const router = useRouter();
  const products = groupProducts(variants);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [ticket, setTicket] = useState<Line[]>([]);
  // null = automatic (by item count); a value = the seller chose by hand, until the ticket is emptied or charged.
  const [manualPrice, setManualPrice] = useState<PriceType | null>(null);
  const [payment, setPayment] = useState<(typeof PAYMENTS)[number][0]>("efectivo");
  const [discountKind, setDiscountKind] = useState<DiscountKind>("porcentaje");
  const [discountRaw, setDiscountRaw] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [customerNote, setCustomerNote] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [sale, setSale] = useState<DoneSale | null>(null);
  const [moving, setMoving] = useState<PosVariant | null>(null);
  const [pending, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);
  // Ready to type (or scan) at the counter without jumping the page on phones.
  useEffect(() => searchRef.current?.focus({ preventScroll: true }), []);

  const q = search.trim().toLowerCase();
  const shown = q ? products.filter((p) => p.name.toLowerCase().includes(q) || p.variants.some((v) => v.sku?.toLowerCase() === q)) : products;
  const open = products.find((p) => p.id === openId) ?? null;
  const cq = customerQuery.trim().toLowerCase();
  const customerMatches = cq && !customerId ? customers.filter((c) => c.name.toLowerCase().includes(cq) || c.phone.includes(cq)).slice(0, 8) : [];
  const units = ticket.reduce((n, l) => n + l.quantity, 0);
  const autoPrice: PriceType = units > 0 && units >= wholesaleMin ? "mayorista" : "minorista";
  const priceType = manualPrice ?? autoPrice;
  // Threshold 0 forces wholesale, Infinity forces retail.
  const cart = priceCart(ticket, priceType === "mayorista" ? 0 : Infinity);
  const discount = discountAmount(discountKind, discountRaw, cart.subtotal);
  const total = cart.subtotal - (discount ?? 0);
  const inTicket = (variantId: string) => ticket.find((l) => l.variantId === variantId)?.quantity ?? 0;

  function add(v: PosVariant) {
    setResult(null);
    setTicket((t) => {
      const found = t.find((l) => l.variantId === v.variantId);
      if (found) return t.map((l) => (l.variantId === v.variantId ? { ...l, quantity: Math.min(v.stock, l.quantity + 1) } : l));
      return [...t, { ...v, quantity: 1 }];
    });
  }
  const setQty = (variantId: string, qty: number) =>
    setTicket((t) => (qty <= 0 ? t.filter((l) => l.variantId !== variantId) : t.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.min(l.stock, qty) } : l))));

  function charge() {
    if (discount === null) return;
    startTransition(async () => {
      const res = await posSaleAction({
        items: ticket.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        priceType,
        paymentMethod: payment,
        customerId,
        notes: notes || undefined,
        discount: discount ? { kind: discountKind, value: Number(discountRaw.replace(",", ".")) } : undefined,
      });
      if (!res.ok) return setResult({ ok: false, text: res.error });
      setResult(null);
      setSale({ number: res.number, total: res.total, detail: `${branchName} · ${sellerName}`, ticket: res.ticket });
      setTicket([]);
      setManualPrice(null);
      setDiscountRaw("");
      setCustomerId(undefined);
      setCustomerQuery("");
      setCustomerNote(null);
      setNotes("");
      setOpenId(null);
      setSearch("");
      router.refresh(); // reload stock numbers
      searchRef.current?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="grid items-start gap-5 pb-20 lg:grid-cols-[minmax(0,1fr)_25rem] lg:pb-0">
      {/* Catalog: products first, then the color × size grid of the one you tap. */}
      <section aria-label="Prendas" className="min-h-[28rem] rounded-2xl bg-white p-4 md:p-5">
        {open ? (
          <VariantPicker product={open} priceType={priceType} lowStock={lowStock} inTicket={inTicket} onAdd={add} onTransfer={setMoving} onBack={() => setOpenId(null)} />
        ) : (
          <>
            <label className="relative block">
              <span className="sr-only">Buscar producto o SKU</span>
              <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-2" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  // A scanned or typed SKU goes straight to the ticket; a single product opens.
                  const bySku = variants.find((v) => v.sku && v.sku.toLowerCase() === q);
                  if (bySku && bySku.stock > 0) {
                    add(bySku);
                    setSearch("");
                  } else if (bySku) setOpenId(bySku.productId); // out here: the grid shows which branch has it
                  else if (shown.length === 1) setOpenId(shown[0].id);
                }}
                placeholder="Buscar producto o escanear SKU"
                className={`${inputClass} h-12 pl-11`}
              />
            </label>
            <p className="mt-3 text-sm text-tinta-2">
              {q ? `${shown.length} ${shown.length === 1 ? "producto" : "productos"}` : `${products.length} productos`} · tocá uno para elegir color y talle
            </p>
            {shown.length === 0 ? (
              <p className="py-16 text-center text-sm text-tinta-2">No hay productos que coincidan con “{search.trim()}”.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {shown.slice(0, 60).map((p) => {
                  const qty = p.variants.reduce((n, v) => n + inTicket(v.variantId), 0);
                  return (
                    <li key={p.id}>
                      <button type="button" onClick={() => setOpenId(p.id)} className="group block w-full text-left">
                        <span className="relative block aspect-[4/5] overflow-hidden rounded-lg bg-niebla">
                          {p.image ? (
                            <Image src={p.image} alt="" fill sizes="(max-width: 640px) 45vw, 200px" className={`object-cover transition-opacity group-hover:opacity-90 ${p.stock === 0 && p.elsewhere.length === 0 ? "opacity-40" : p.stock === 0 ? "opacity-70" : ""}`} />
                          ) : (
                            <ImageOff size={22} aria-hidden className="absolute inset-0 m-auto text-borde" />
                          )}
                          {qty > 0 && (
                            <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-sm bg-noche px-1.5 text-xs font-bold text-white tabular-nums">
                              {qty}
                            </span>
                          )}
                        </span>
                        <span className="mt-2 block truncate text-sm font-medium group-hover:underline">{p.name}</span>
                        <span className="block text-sm tabular-nums">
                          {formatARS(priceType === "mayorista" ? p.priceWholesale : p.priceRetail)}
                          <span className={`ml-1.5 text-xs ${p.stock > 0 ? "text-tinta-2" : p.elsewhere.length ? "font-semibold text-hoja" : "font-semibold text-error"}`}>
                            {p.stock > 0 ? `${p.stock} en stock` : p.elsewhere.length ? `Hay en ${whereElse(p.elsewhere)}` : "Agotado"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {shown.length > 60 && <p className="mt-4 text-center text-sm text-tinta-2">Mostrando 60 de {shown.length}. Escribí para achicar la lista.</p>}
          </>
        )}
      </section>

      {/* Ticket */}
      <section id="ticket" aria-labelledby="ticket-titulo" className="space-y-5 rounded-2xl bg-white p-4 md:p-5 lg:sticky lg:top-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="ticket-titulo" className="text-lg font-semibold">
            Ticket {cart.totalQty > 0 && <span className="font-normal text-tinta-2">· {cart.totalQty} {cart.totalQty === 1 ? "prenda" : "prendas"}</span>}
          </h2>
          {ticket.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setTicket([]);
                setManualPrice(null);
              }}
              className="text-sm text-tinta-2 hover:text-error"
            >
              Vaciar
            </button>
          )}
        </div>

        <div className="flex gap-1 rounded-lg bg-niebla p-1" role="radiogroup" aria-label="Tipo de precio">
          {(["minorista", "mayorista"] as const).map((t) => (
            // Picking what the count would pick anyway goes back to automatic.
            <button key={t} type="button" role="radio" aria-checked={priceType === t} onClick={() => setManualPrice(t === autoPrice ? null : t)} className={segment(priceType === t)}>
              {t === "minorista" ? "Minorista" : "Mayorista"}
            </button>
          ))}
        </div>
        <p className="-mt-1 text-xs text-tinta-2" aria-live="polite">
          {manualPrice ? (
            <>
              Elegido a mano.{" "}
              <button type="button" onClick={() => setManualPrice(null)} className="font-medium text-tinta underline underline-offset-2">
                Volver a automático
              </button>
            </>
          ) : autoPrice === "mayorista" ? (
            `Mayorista automático: ${wholesaleMin} ${wholesaleMin === 1 ? "prenda" : "prendas"} o más.`
          ) : units > 0 ? (
            `Faltan ${wholesaleMin - units} para precio mayorista.`
          ) : (
            `Desde ${wholesaleMin} ${wholesaleMin === 1 ? "prenda" : "prendas"} pasa solo a mayorista.`
          )}
        </p>

        {ticket.length === 0 ? (
          <p className="flex flex-col items-center gap-2 py-8 text-center text-sm text-tinta-2">
            <ShoppingBag size={22} aria-hidden className="text-borde" />
            Tocá un producto y elegí color y talle para sumarlo.
          </p>
        ) : (
          <ul className="divide-y divide-linea">
            {cart.lines.map((l) => (
              <li key={l.variantId} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{l.productName}</p>
                  <p className="text-xs text-tinta-2">
                    {l.color} · {l.size} · {formatARS(l.unitPrice)} c/u
                  </p>
                </div>
                <p className="text-right text-sm font-semibold tabular-nums">{formatARS(l.lineTotal)}</p>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={`Una menos de ${l.productName} ${l.color} ${l.size}`} onClick={() => setQty(l.variantId, l.quantity - 1)} className="flex size-8 items-center justify-center rounded-md border border-linea hover:border-borde">
                    <Minus size={14} aria-hidden />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={l.stock}
                    value={l.quantity}
                    aria-label={`Cantidad ${l.productName} ${l.color} ${l.size}`}
                    onChange={(e) => setQty(l.variantId, Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    className="h-8 w-12 rounded-md border border-linea text-center text-sm tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label={`Una más de ${l.productName} ${l.color} ${l.size}`}
                    disabled={l.quantity >= l.stock}
                    onClick={() => setQty(l.variantId, l.quantity + 1)}
                    className="flex size-8 items-center justify-center rounded-md border border-linea hover:border-borde disabled:opacity-40"
                  >
                    <Plus size={14} aria-hidden />
                  </button>
                  {l.quantity >= l.stock && <span className="ml-1 text-xs text-flor-texto">máx. {l.stock}</span>}
                </div>
                <button type="button" onClick={() => setQty(l.variantId, 0)} className="self-center text-right text-xs text-tinta-2 hover:text-error">
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2 border-t border-linea pt-4 text-sm">
          <p className="flex justify-between">
            <span className="text-tinta-2">Subtotal</span>
            <span className="tabular-nums">{formatARS(cart.subtotal)}</span>
          </p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-tinta-2">Descuento</span>
            <div className="flex items-center gap-2">
              <div className="flex rounded-md border border-linea p-0.5" role="radiogroup" aria-label="Tipo de descuento">
                {(
                  [
                    ["porcentaje", "%"],
                    ["monto", "$"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={discountKind === k}
                    aria-label={k === "porcentaje" ? "Porcentaje" : "Monto en pesos"}
                    onClick={() => setDiscountKind(k)}
                    className={`w-8 rounded-[4px] py-1 text-sm font-semibold ${discountKind === k ? "bg-noche text-white" : "text-tinta-2 hover:text-tinta"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                inputMode="decimal"
                value={discountRaw}
                onChange={(e) => setDiscountRaw(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="0"
                aria-label={discountKind === "porcentaje" ? "Descuento en porcentaje" : "Descuento en pesos"}
                aria-invalid={discount === null}
                aria-describedby="descuento-nota"
                className={`h-8 w-24 rounded-md border px-2 text-right text-sm tabular-nums ${discount === null ? "border-error" : "border-linea hover:border-borde"}`}
              />
            </div>
          </div>
          <p id="descuento-nota" className={`text-right text-xs ${discount === null ? "text-error" : "text-tinta-2"}`}>
            {discount === null
              ? discountKind === "porcentaje"
                ? "Hasta 100%."
                : `Hasta ${formatARS(cart.subtotal)}, en pesos enteros.`
              : discount > 0
                ? `−${formatARS(discount)}`
                : ""}
          </p>
          <p className="flex items-baseline justify-between border-t border-linea pt-3">
            <span className="text-base font-semibold">Total</span>
            <span className="text-3xl font-bold tracking-tight [font-variant-numeric:proportional-nums]">{formatARS(total)}</span>
          </p>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Medio de pago</legend>
          <div role="radiogroup" aria-label="Medio de pago" className="grid grid-cols-2 gap-1 rounded-lg bg-niebla p-1">
            {PAYMENTS.map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={payment === k} onClick={() => setPayment(k)} className={segment(payment === k)}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="relative">
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor="pos-cliente" className="text-sm font-medium">
              Cliente <span className="font-normal text-tinta-2">(opcional)</span>
            </label>
            <NewCustomer
              query={customerId ? "" : customerQuery}
              onCreated={(c, existed) => {
                setCustomerId(c.id);
                setCustomerQuery(`${c.name} (${c.phone})`);
                setCustomerNote(existed ? `Ese teléfono ya era de ${c.name}: quedó elegida esa ficha.` : `Se dio de alta a ${c.name}.`);
                router.refresh();
              }}
            />
          </div>
          <label className="block">
            <input
              id="pos-cliente"
              value={customerQuery}
              onChange={(e) => {
                setCustomerQuery(e.target.value);
                setCustomerId(undefined);
                setCustomerNote(null);
              }}
              placeholder="Nombre o teléfono"
              className={inputClass}
            />
          </label>
          {customerId && <Check size={16} aria-label="Cliente elegido" className="absolute right-3 top-[2.45rem] text-ok" />}
          {customerNote && (
            <p role="status" className="mt-1.5 text-xs text-hoja">
              {customerNote}
            </p>
          )}
          {customerMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-borde bg-white text-sm">
              {customerMatches.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerId(c.id);
                      setCustomerQuery(`${c.name} (${c.phone})`);
                    }}
                    className="w-full px-3 py-2.5 text-left hover:bg-niebla"
                  >
                    {c.name} <span className="text-tinta-2">· {c.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <details className="group text-sm">
          <summary className="w-fit cursor-pointer font-medium text-tinta-2 hover:text-tinta">{notes ? "Nota agregada" : "Agregar una nota"}</summary>
          <input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} aria-label="Nota de la venta" className={`${inputClass} mt-2`} />
        </details>

        {result && (
          <p role={result.ok ? "status" : "alert"} className={`flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium ${result.ok ? "bg-ok-suave text-ok" : "bg-error-suave text-error"}`}>
            {result.ok && <Check size={16} aria-hidden />} {result.text}
          </p>
        )}
        <SaleDone sale={sale} onClose={() => setSale(null)} />
        <PosTransfer key={moving?.variantId ?? "none"} variant={moving} branchName={branchName} onClose={() => setMoving(null)} />
        <button
          type="button"
          disabled={pending || ticket.length === 0 || discount === null}
          onClick={charge}
          className="flex h-14 w-full items-center justify-center rounded-md bg-noche text-base font-semibold text-white transition-colors hover:bg-noche-2 disabled:bg-dia disabled:text-apagado"
        >
          {pending ? "Registrando…" : ticket.length ? `Cobrar ${formatARS(total)}` : "Cobrar"}
        </button>
      </section>

      {/* Phones: the ticket sits below the catalog, so keep the total in reach. */}
      {ticket.length > 0 && (
        <a href="#ticket" className="fixed inset-x-3 bottom-3 z-20 flex h-14 items-center justify-between rounded-md bg-noche px-5 font-semibold text-white lg:hidden">
          <span>
            Ver ticket · {cart.totalQty} {cart.totalQty === 1 ? "prenda" : "prendas"}
          </span>
          <span className="tabular-nums">{formatARS(total)}</span>
        </a>
      )}
    </div>
  );
}

/** Color rows × size columns; each cell shows stock and adds one to the ticket. */
function VariantPicker({
  product,
  priceType,
  lowStock,
  inTicket,
  onAdd,
  onTransfer,
  onBack,
}: {
  product: Product;
  priceType: PriceType;
  lowStock: number;
  inTicket: (variantId: string) => number;
  onAdd: (v: PosVariant) => void;
  onTransfer: (v: PosVariant) => void;
  onBack: () => void;
}) {
  const colors = [...new Set(product.variants.map((v) => v.color))];
  const sizes = [...new Set(product.variants.map((v) => v.size))].sort(sortSizes);
  const cell = (color: string, size: string) => product.variants.find((v) => v.color === color && v.size === size);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus({ preventScroll: true }), []);

  return (
    <div>
      <button ref={back} type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-tinta-2 hover:text-tinta">
        <ArrowLeft size={16} aria-hidden /> Volver a productos
      </button>
      <div className="mt-4 flex items-start gap-4">
        <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-lg bg-niebla sm:w-24">
          {product.image ? <Image src={product.image} alt="" fill sizes="96px" className="object-cover" /> : <ImageOff size={20} aria-hidden className="absolute inset-0 m-auto text-borde" />}
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold leading-tight">{product.name}</h2>
          <p className="mt-1 text-sm tabular-nums">
            <span className={priceType === "minorista" ? "font-semibold" : "text-tinta-2"}>Minorista {formatARS(product.priceRetail)}</span>
            <span className="text-tinta-2"> · </span>
            <span className={priceType === "mayorista" ? "font-semibold" : "text-tinta-2"}>Mayorista {formatARS(product.priceWholesale)}</span>
          </p>
          <p className="mt-1 text-sm text-tinta-2">{product.stock} en stock · cada toque suma una prenda al ticket</p>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-separate border-spacing-1.5 text-sm">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Color
              </th>
              {sizes.map((s) => (
                <th key={s} scope="col" className="pb-1 text-center text-xs font-semibold text-tinta-2">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {colors.map((c) => (
              <tr key={c}>
                <th scope="row" className="whitespace-nowrap pr-2 text-left font-medium">
                  {c}
                </th>
                {sizes.map((s) => {
                  const v = cell(c, s);
                  if (!v) return <td key={s} aria-label="No existe" className="h-14 rounded-md bg-niebla/60" />;
                  const n = inTicket(v.variantId);
                  const full = n >= v.stock;
                  const away = v.elsewhere.reduce((t, o) => t + o.stock, 0);
                  const awayIn = whereElse(v.elsewhere.map((o) => o.branch));
                  return (
                    <td key={s} className="p-0">
                      <button
                        type="button"
                        disabled={(v.stock === 0 && away === 0) || (v.stock > 0 && full)}
                        onClick={() => (v.stock === 0 ? onTransfer(v) : onAdd(v))}
                        aria-label={`${c}, talle ${s}: ${
                          v.stock > 0 ? `${v.stock} en stock` : away ? `sin stock acá, hay ${away} en ${v.elsewhere.map((o) => `${o.branch} (${o.stock})`).join(", ")}; tocá para traer` : "agotado"
                        }${n ? `, ${n} en el ticket` : ""}`}
                        title={v.stock === 0 && away ? `Hay en ${v.elsewhere.map((o) => `${o.branch}: ${o.stock}`).join(" · ")}` : undefined}
                        className={`relative flex h-14 w-full min-w-14 flex-col items-center justify-center rounded-md border text-xs transition-colors ${
                          n > 0 ? "border-noche bg-noche text-white" : "border-linea hover:border-tinta-2 disabled:hover:border-linea"
                        } disabled:cursor-not-allowed`}
                      >
                        {v.stock === 0 && away > 0 ? (
                          // Not out: it is on another branch's shelf. Can't be sold from this counter, so the cell stays disabled.
                          <>
                            <span className="max-w-full truncate px-1 font-semibold text-hoja">{awayIn}</span>
                            <span className="text-tinta-2 tabular-nums">hay {away} · traer</span>
                          </>
                        ) : v.stock === 0 ? (
                          <span className="font-semibold text-error">Agotado</span>
                        ) : (
                          <>
                            <span className={`text-base font-semibold tabular-nums ${n > 0 ? "" : v.stock <= lowStock ? "text-flor-texto" : ""}`}>{n > 0 ? `${n}` : v.stock}</span>
                            <span className={n > 0 ? "text-white/80" : "text-tinta-2"}>{n > 0 ? (full ? "todo el stock" : `de ${v.stock}`) : "en stock"}</span>
                          </>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
