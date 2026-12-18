"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { formatARS } from "@/lib/format";
import { sortSizes } from "@/lib/sizes";
import { inputClass, panelBox, primaryButton } from "@/components/admin/ui";
import { savePurchaseAction, searchPurchaseProductsAction } from "./actions";

export type BuyProduct = { id: string; name: string; cost: number | null; variants: { id: string; color: string; size: string; stock: number }[] };
type Line = { product: BuyProduct; cost: string; qty: Record<string, string> };

const NEW = "nuevo";
const units = (l: Line) => Object.values(l.qty).reduce((n, q) => n + Math.max(0, Math.floor(Number(q) || 0)), 0);

/** One supplier delivery: pick the supplier, add products, type units per color × size and the unit cost. */
export function NewPurchase({ suppliers, branches }: { suppliers: { id: string; name: string }[]; branches: { id: string; name: string }[] }) {
  const [branch, setBranch] = useState(branches[0]?.id ?? "");
  const router = useRouter();
  const [supplier, setSupplier] = useState(suppliers.length ? "" : NEW);
  const [newName, setNewName] = useState("");
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState<{ error?: string; message?: string }>();
  const [saving, startSaving] = useTransition();

  const [results, setResults] = useState<{ q: string; items: BuyProduct[] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");
  useEffect(() => () => clearTimeout(timer.current), []);

  // Asks the database 1 s after the last keystroke; an answer for an older text is dropped.
  function onSearch(value: string) {
    setSearch(value);
    clearTimeout(timer.current);
    const q = value.trim();
    latest.current = q;
    if (!q) return;
    timer.current = setTimeout(async () => {
      const items = await searchPurchaseProductsAction(q).catch(() => []);
      if (latest.current === q) setResults({ q, items });
    }, 1000);
  }

  const current = results?.q === search.trim() ? results.items : null;
  const searching = search.trim() !== "" && current === null;
  const free = (current ?? []).filter((p) => !lines.some((l) => l.product.id === p.id));
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const totalUnits = lines.reduce((n, l) => n + units(l), 0);
  const total = lines.reduce((n, l) => n + units(l) * (Number(l.cost) || 0), 0);
  const missingCost = lines.some((l) => units(l) > 0 && l.cost.trim() === "");

  function pick(p: BuyProduct) {
    setLines((ls) => [...ls, { product: p, cost: p.cost?.toString() ?? "", qty: {} }]);
    onSearch("");
  }

  function save() {
    setState(undefined);
    const items = lines.flatMap((l) =>
      Object.entries(l.qty)
        .map(([variant_id, q]) => ({ variant_id, quantity: Math.floor(Number(q) || 0), unit_cost: Math.round(Number(l.cost)) }))
        .filter((i) => i.quantity > 0),
    );
    startSaving(async () => {
      const res = await savePurchaseAction({ supplierId: supplier && supplier !== NEW ? supplier : null, branchId: branch, newSupplier: supplier === NEW ? newName : "", note, items });
      if (!res.ok) return setState({ error: res.error });
      setLines([]);
      setNote("");
      setNewName("");
      setState({ message: `Compra guardada: ${res.units} ${res.units === 1 ? "prenda sumada" : "prendas sumadas"} al stock.` });
      router.refresh();
    });
  }

  return (
    <form
      className={`${panelBox} space-y-6`}
      aria-labelledby="nueva"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2 id="nueva" className="font-semibold">Nueva compra</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        {branches.length > 1 && (
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium">Entra en la sucursal</span>
            <select value={branch} onChange={(e) => setBranch(e.target.value)} className={inputClass}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Proveedor</span>
          <select required value={supplier} onChange={(e) => setSupplier(e.target.value)} className={inputClass}>
            <option value="" disabled>Elegí uno</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
            <option value={NEW}>+ Nuevo proveedor</option>
          </select>
        </label>
        {supplier === NEW && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Nombre del proveedor</span>
            <input required maxLength={80} value={newName} onChange={(e) => setNewName(e.target.value)} className={inputClass} />
          </label>
        )}
      </div>

      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Agregar producto</span>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder="Escribí el nombre…"
            aria-controls="compra-resultados"
            className={inputClass}
          />
        </label>
        {search.trim() && (
          <div id="compra-resultados" aria-live="polite" className="mt-2 rounded-md border border-linea">
            {searching ? (
              <p className="px-3 py-2.5 text-sm text-tinta-2">Buscando…</p>
            ) : free.length === 0 ? (
              <p className="px-3 py-2.5 text-sm text-tinta-2">{current?.length ? "Ya agregaste todo lo que coincide." : "No hay productos con ese nombre."}</p>
            ) : (
              <ul className="max-h-72 divide-y divide-linea overflow-y-auto">
                {free.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => pick(p)} className="flex w-full items-baseline gap-3 px-3 py-2.5 text-left text-sm hover:bg-niebla focus-visible:bg-niebla">
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      <span className="shrink-0 text-xs text-tinta-2 tabular-nums">
                        {p.variants.length} {p.variants.length === 1 ? "talle" : "talles"} · {p.variants.reduce((n, v) => n + v.stock, 0)} en stock
                        {p.cost !== null && ` · costo ${formatARS(p.cost)}`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {lines.map((l, i) => {
        const colors = [...new Set(l.product.variants.map((v) => v.color))];
        const sizes = [...new Set(l.product.variants.map((v) => v.size))].sort(sortSizes);
        const cell = new Map(l.product.variants.map((v) => [`${v.color}|${v.size}`, v]));
        return (
          <section key={l.product.id} aria-label={l.product.name} className="rounded-md border border-linea p-4">
            <header className="mb-3 flex flex-wrap items-end gap-3">
              <h3 className="mr-auto font-semibold">{l.product.name}</h3>
              <label className="block w-36">
                <span className="mb-1 block text-xs font-medium text-tinta-2">Costo por prenda</span>
                <span className="relative block">
                  <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2">$</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    required={units(l) > 0}
                    value={l.cost}
                    onChange={(e) => update(i, { cost: e.target.value })}
                    className={`${inputClass} pl-7`}
                  />
                </span>
              </label>
              <button
                type="button"
                onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                aria-label={`Quitar ${l.product.name}`}
                className="rounded-md p-2 text-tinta-2 hover:bg-niebla hover:text-tinta"
              >
                <X size={18} aria-hidden />
              </button>
            </header>
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead>
                  <tr>
                    <th><span className="sr-only">Color</span></th>
                    {sizes.map((s) => (
                      <th key={s} scope="col" className="min-w-16 px-1 pb-1 text-center text-xs font-medium text-tinta-2">{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {colors.map((c) => (
                    <tr key={c}>
                      <th scope="row" className="whitespace-nowrap py-1 pr-3 text-left font-normal text-tinta-2">{c}</th>
                      {sizes.map((s) => {
                        const v = cell.get(`${c}|${s}`);
                        if (!v) return <td key={s} className="p-1 text-center text-apagado" aria-label="No existe">·</td>;
                        return (
                          <td key={s} className="p-1">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              step={1}
                              placeholder="0"
                              value={l.qty[v.id] ?? ""}
                              onChange={(e) => update(i, { qty: { ...l.qty, [v.id]: e.target.value } })}
                              aria-label={`${c}, talle ${s}: unidades que entran (hay ${v.stock})`}
                              title={`Hay ${v.stock}`}
                              className="h-10 w-16 rounded-md border border-borde bg-white text-center font-semibold tabular-nums hover:border-tinta-2 focus:border-hoja"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-tinta-2">
              {units(l)} {units(l) === 1 ? "prenda" : "prendas"}
              {l.cost.trim() !== "" && ` · ${formatARS(units(l) * Number(l.cost))}`}
              {l.product.cost !== null && Number(l.cost) !== l.product.cost && l.cost.trim() !== "" && ` · el costo pasa de ${formatARS(l.product.cost)} a ${formatARS(Number(l.cost))}`}
            </p>
          </section>
        );
      })}
      {lines.length === 0 && <p className="rounded-md bg-niebla px-4 py-6 text-center text-sm text-tinta-2">Agregá los productos que llegaron. ¿Un talle o color nuevo? Crealo antes en el producto.</p>}

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">
          Nota <span className="font-normal text-tinta-2">(opcional: remito, factura, forma de pago)</span>
        </span>
        <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-4">
        <p className="text-sm" aria-live="polite">
          <span className="font-semibold tabular-nums">{formatARS(total)}</span>
          <span className="text-tinta-2"> · {totalUnits} {totalUnits === 1 ? "prenda" : "prendas"}</span>
        </p>
        <button type="submit" disabled={saving || totalUnits === 0 || missingCost} className={primaryButton}>
          {saving ? "Guardando…" : "Guardar compra"}
        </button>
      </div>
      {state && (
        <p role="status" className={`text-sm ${state.error ? "text-error" : "text-ok"}`}>
          {state.error ?? state.message}
        </p>
      )}
    </form>
  );
}
