"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Trash2, X } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { SIZE_PRESETS, variantKey } from "@/lib/product-editor";
import { sortSizes } from "@/lib/sizes";
import { formatARS } from "@/lib/format";
import { slugify } from "@/lib/slug";
import { shrinkImage } from "@/lib/shrink-image";
import { ImageLibrary } from "@/components/admin/ImageLibrary";
import { Feedback, inputClass, primaryButton } from "@/components/admin/ui";
import { createImageUploadsAction, deleteVariantAction, saveProductAction } from "../actions";

type Variant = { id: string; color: string; size: string; stock: number };
export type EditorProduct = {
  id: string;
  isNew: boolean;
  name: string;
  slug: string;
  description: string;
  category_id: string | null;
  price_retail: number | null;
  price_wholesale: number | null;
  cost: number | null;
  featured: boolean;
  active: boolean;
  images: string[];
  variants: Variant[];
};

type Photo = { url: string; uploading?: boolean };
const section = "rounded-2xl bg-white p-5 md:p-6";
const sectionTitle = "text-lg font-semibold tracking-tight";

function TagInput({ values, locked, onChange, label, placeholder }: { values: string[]; locked: Set<string>; onChange: (v: string[]) => void; label: string; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const next = raw.split(",").map((s) => s.trim()).filter(Boolean);
    const merged = [...values];
    for (const n of next) if (!merged.some((v) => v.toLowerCase() === n.toLowerCase())) merged.push(n.slice(0, 40));
    onChange(merged);
    setDraft("");
  };
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-linea bg-white px-2 py-1.5 focus-within:border-hoja">
      {values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded-full bg-niebla py-1 pl-3 pr-1.5 text-sm font-medium">
          {v}
          {locked.has(v) ? (
            <span className="w-1" />
          ) : (
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Quitar ${v}`} className="rounded-full p-0.5 text-tinta-2 hover:bg-dia hover:text-tinta">
              <X size={14} aria-hidden />
            </button>
          )}
        </span>
      ))}
      <input
        value={draft}
        aria-label={label}
        placeholder={values.length ? "" : placeholder}
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (draft.trim()) add(draft);
          } else if (e.key === "Backspace" && !draft) {
            const last = [...values].reverse().find((v) => !locked.has(v));
            if (last) onChange(values.filter((x) => x !== last));
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
        className="min-w-28 flex-1 bg-transparent px-1 py-1 text-base outline-none placeholder:text-apagado"
      />
    </div>
  );
}

export function ProductEditor({
  product,
  categories,
  created,
  branches,
}: {
  product: EditorProduct;
  categories: { id: string; name: string }[];
  created: boolean;
  branches: { id: string; name: string }[];
}) {
  const [stockBranch, setStockBranch] = useState(branches[0]?.id ?? "");
  const router = useRouter();
  const [name, setName] = useState(product.name);
  const [slug, setSlug] = useState(product.slug);
  const [description, setDescription] = useState(product.description);
  const [categoryId, setCategoryId] = useState(product.category_id ?? "");
  const [retail, setRetail] = useState(product.price_retail?.toString() ?? "");
  const [wholesale, setWholesale] = useState(product.price_wholesale?.toString() ?? "");
  const [cost, setCost] = useState(product.cost?.toString() ?? "");
  const [active, setActive] = useState(product.active);
  const [featured, setFeatured] = useState(product.featured);
  const [photos, setPhotos] = useState<Photo[]>(product.images.map((url) => ({ url })));
  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  const existing = product.variants.filter((v) => !deleted.has(v.id));
  const lockedColors = new Set(existing.map((v) => v.color));
  const lockedSizes = new Set(existing.map((v) => v.size));
  const [colors, setColors] = useState<string[]>([...lockedColors]);
  const [sizes, setSizes] = useState<string[]>([...lockedSizes].sort(sortSizes));
  const [stock, setStock] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<{ error?: string; message?: string } | undefined>(created ? { message: "Producto creado. Ya está en la tienda si lo dejaste visible." } : undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [saving, startSaving] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  // Any edit marks the form dirty; leaving with unsaved changes asks first.
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setDirty(true);
  };
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const existingByKey = new Map(existing.map((v) => [variantKey(v.color, v.size), v]));
  const newCombos = colors.flatMap((c) => sizes.filter((s) => !existingByKey.has(variantKey(c, s))).map((s) => variantKey(c, s)));
  const newUnits = newCombos.reduce((n, k) => n + Math.max(0, Math.floor(Number(stock[k]) || 0)), 0);
  const r = Number(retail);
  const w = Number(wholesale);
  const discount = r > 0 && w > 0 && w < r ? Math.round((1 - w / r) * 100) : null;
  const c = cost.trim() === "" ? null : Number(cost);
  const gain = (price: number, cost: number) => `${formatARS(price - cost)} (${Math.round(((price - cost) / price) * 100)}%)`;
  const uploading = photos.some((p) => p.uploading);

  async function addFiles(picked: File[]) {
    setPhotoError(null);
    if (!picked.length) return;
    const files = await Promise.all(picked.map(shrinkImage));
    const prep = await createImageUploadsAction(
      product.id,
      files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
    );
    if (!prep.ok) return setPhotoError(prep.error);
    const previews = files.map((f) => URL.createObjectURL(f));
    setPhotos((p) => [...p, ...previews.map((url) => ({ url, uploading: true }))]);
    setDirty(true);
    const storage = createBrowserSupabase().storage.from("products");
    await Promise.all(
      prep.uploads.map(async (u, i) => {
        const { error } = await storage.uploadToSignedUrl(u.path, u.token, files[i], { contentType: files[i].type });
        setPhotos((p) =>
          error ? p.filter((x) => x.url !== previews[i]) : p.map((x) => (x.url === previews[i] ? { url: u.publicUrl } : x)),
        );
        if (error) setPhotoError(`No se pudo subir ${files[i].name}.`);
        URL.revokeObjectURL(previews[i]);
      }),
    );
  }

  // Ctrl+V anywhere on the page adds copied images; pasting plain text into a field is left alone.
  const addFilesRef = useRef(addFiles);
  useEffect(() => {
    addFilesRef.current = addFiles;
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (!images.length) return;
      e.preventDefault();
      addFilesRef.current(images);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  function movePhoto(i: number, delta: -1 | 1) {
    setPhotos((p) => {
      const next = [...p];
      [next[i], next[i + delta]] = [next[i + delta], next[i]];
      return next;
    });
    setDirty(true);
  }

  function save() {
    setState(undefined);
    startSaving(async () => {
      const res = await saveProductAction({
        id: product.id,
        isNew: product.isNew,
        name,
        slug: slug || undefined,
        description,
        categoryId: categoryId || null,
        priceRetail: Math.round(r),
        priceWholesale: Math.round(w),
        cost: c === null ? null : Math.round(c),
        featured,
        active,
        images: photos.map((p) => p.url),
        colors,
        sizes,
        stockBranchId: stockBranch,
        stock: Object.fromEntries(Object.entries(stock).map(([k, v]) => [k, Number(v) || 0])),
      });
      if (!res.ok) return setState({ error: res.error });
      setDirty(false);
      if (product.isNew) router.replace(`/admin/productos/${res.id}?creado=1`);
      else {
        setStock({});
        setState({ message: "Cambios guardados." });
        router.refresh();
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
    >
      <div className="space-y-5">
        <section className={section} aria-labelledby="datos">
          <h2 id="datos" className={sectionTitle}>Datos</h2>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Nombre</span>
              <input
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(e) => touch(setName)(e.target.value)}
                placeholder="Vestido Lino Midi"
                className={`${inputClass} text-lg font-semibold`}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Descripción</span>
              <textarea
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(e) => touch(setDescription)(e.target.value)}
                placeholder="Tela, calce, largo y cuidados. Es lo que lee la clienta en la tienda."
                className={inputClass}
              />
            </label>
            <details className="group text-sm">
              <summary className="cursor-pointer text-tinta-2 hover:text-tinta">
                Dirección en la tienda: <span className="font-medium text-tinta">/producto/{slug || slugify(name) || "…"}</span>
              </summary>
              <input
                value={slug}
                maxLength={140}
                onChange={(e) => touch(setSlug)(e.target.value)}
                placeholder={slugify(name) || "se-genera-con-el-nombre"}
                aria-label="Dirección del producto en la tienda"
                className={`${inputClass} mt-2`}
              />
            </details>
          </div>
        </section>

        <section className={section} aria-labelledby="fotos">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="fotos" className={sectionTitle}>Fotos</h2>
              <p className="text-sm text-tinta-2">La primera es la portada</p>
            </div>
            <ImageLibrary
              multiple
              exclude={photos.map((p) => p.url)}
              onPick={(urls) => {
                setPhotos((p) => [...p, ...urls.map((url) => ({ url }))]);
                setDirty(true);
              }}
            />
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              addFiles([...e.dataTransfer.files]);
            }}
            className={`mt-4 grid grid-cols-3 gap-3 rounded-xl transition-colors sm:grid-cols-4 ${dragOver ? "bg-niebla outline-2 outline-dashed outline-hoja" : ""}`}
          >
            {photos.map((p, i) => (
              <figure key={p.url} className="group relative">
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-niebla">
                  <Image src={p.url} alt={`Foto ${i + 1} de ${name || "el producto"}`} fill sizes="200px" unoptimized={p.uploading} className={`object-cover ${p.uploading ? "opacity-50" : ""}`} />
                  {p.uploading && <LoaderCircle size={22} aria-label="Subiendo" className="absolute inset-0 m-auto animate-spin text-noche" />}
                  {i === 0 && !p.uploading && <span className="absolute left-2 top-2 rounded-full bg-noche px-2 py-0.5 text-[11px] font-bold text-white">Portada</span>}
                </div>
                {!p.uploading && (
                  <figcaption className="mt-1 flex items-center justify-between text-tinta-2">
                    <button type="button" disabled={i === 0} onClick={() => movePhoto(i, -1)} aria-label="Mover antes" className="rounded p-1 hover:bg-niebla hover:text-tinta disabled:opacity-30">
                      <ChevronLeft size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotos((x) => x.filter((_, j) => j !== i));
                        setDirty(true);
                      }}
                      aria-label={`Quitar foto ${i + 1}`}
                      className="rounded p-1 hover:bg-error-suave hover:text-error"
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                    <button type="button" disabled={i === photos.length - 1} onClick={() => movePhoto(i, 1)} aria-label="Mover después" className="rounded p-1 hover:bg-niebla hover:text-tinta disabled:opacity-30">
                      <ChevronRight size={16} aria-hidden />
                    </button>
                  </figcaption>
                )}
              </figure>
            ))}
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-dia px-2 text-center text-sm text-tinta-2 transition-colors hover:border-hoja hover:bg-niebla hover:text-tinta"
            >
              <ImagePlus size={24} strokeWidth={1.5} aria-hidden />
              <span>
                <span className="font-semibold text-tinta">Agregar fotos</span>
                <span className="mt-0.5 block text-xs">arrastralas o pegalas con Ctrl + V</span>
              </span>
            </button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          {photoError && (
            <p role="alert" className="mt-3 text-sm text-error">
              {photoError}
            </p>
          )}
        </section>

        <section className={section} aria-labelledby="talles">
          <h2 id="talles" className={sectionTitle}>Colores, talles y stock</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-sm font-medium">Colores</span>
              <TagInput values={colors} locked={lockedColors} onChange={touch(setColors)} label="Agregar color" placeholder="Negro, Rosa viejo… (Enter para agregar)" />
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium">Talles</span>
              <TagInput values={sizes} locked={lockedSizes} onChange={(v) => touch(setSizes)([...v].sort(sortSizes))} label="Agregar talle" placeholder="Elegí abajo o escribí uno" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SIZE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => touch(setSizes)([...new Set([...sizes, ...p.sizes])].sort(sortSizes))}
                    className="rounded-full border border-linea px-3 py-1 text-xs font-semibold text-tinta-2 transition-colors hover:border-hoja hover:text-tinta"
                  >
                    + {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {colors.length > 0 && sizes.length > 0 ? (
            <div className="mt-5 overflow-x-auto">
              <table className="border-separate border-spacing-0 text-sm">
                <caption className="pb-2 text-left text-sm text-tinta-2">Unidades de cada color en cada talle</caption>
                <thead>
                  <tr>
                    <th scope="col" className="sticky left-0 bg-white pb-2 pr-3 text-left text-xs font-medium text-tinta-2">Color</th>
                    {sizes.map((s) => (
                      <th key={s} scope="col" className="px-1 pb-2 text-center text-xs font-bold">{s}</th>
                    ))}
                    <th scope="col" className="pb-2 pl-6 text-right text-xs font-medium text-tinta-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {colors.map((c) => {
                    let total = 0;
                    return (
                      <tr key={c}>
                        <th scope="row" className="sticky left-0 whitespace-nowrap border-t border-linea bg-white py-2 pr-3 text-left font-medium">{c}</th>
                        {sizes.map((s) => {
                          const k = variantKey(c, s);
                          const v = existingByKey.get(k);
                          total += v ? v.stock : Math.max(0, Math.floor(Number(stock[k]) || 0));
                          return (
                            <td key={s} className="border-t border-linea px-1 py-2 text-center">
                              {v ? (
                                <span className="group/cell relative inline-flex h-10 w-16 items-center justify-center rounded-lg bg-niebla font-semibold" title="Ya creado · ajustalo en Stock">
                                  <span className={v.stock === 0 ? "text-apagado" : ""}>{v.stock}</span>
                                  {v.stock === 0 && (
                                    <button
                                      type="button"
                                      aria-label={`Borrar ${c} talle ${s}`}
                                      onClick={async () => {
                                        await deleteVariantAction(product.id, v.id);
                                        setDeleted((d) => new Set(d).add(v.id));
                                      }}
                                      className="absolute -right-1.5 -top-1.5 hidden rounded-full bg-white p-0.5 text-error shadow-[0_1px_4px_rgb(20_26_26/0.2)] group-hover/cell:block focus-visible:block"
                                    >
                                      <X size={12} aria-hidden />
                                    </button>
                                  )}
                                </span>
                              ) : (
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  step={1}
                                  value={stock[k] ?? ""}
                                  placeholder="0"
                                  aria-label={`Unidades de ${c} talle ${s}`}
                                  data-stock-cell
                                  onChange={(e) => touch(setStock)({ ...stock, [k]: e.target.value })}
                                  onKeyDown={(e) => {
                                    // Enter moves to the next cell like a spreadsheet instead of submitting the form.
                                    if (e.key !== "Enter") return;
                                    e.preventDefault();
                                    const cells = [...document.querySelectorAll<HTMLInputElement>("[data-stock-cell]")];
                                    cells[cells.indexOf(e.currentTarget) + 1]?.focus();
                                  }}
                                  className="h-10 w-16 rounded-lg border border-linea bg-white text-center text-base font-semibold [appearance:textfield] placeholder:font-normal placeholder:text-apagado focus:border-hoja [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                />
                              )}
                            </td>
                          );
                        })}
                        <td className="border-t border-linea py-2 pl-6 text-right font-semibold">{total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {branches.length > 1 && newUnits > 0 && (
                <label className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-tinta-2">Las {newUnits} unidades nuevas entran en</span>
                  <select value={stockBranch} onChange={(e) => touch(setStockBranch)(e.target.value)} className="rounded-md border border-borde bg-white px-2 py-1.5 font-medium">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {existing.length > 0 && (
                <p className="mt-3 text-xs text-tinta-2">
                  Los casilleros grises ya existen: su stock se cambia en <Link href="/admin/stock" className="underline">Stock</Link>, así queda registrado. Un talle en 0 se puede borrar.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-5 rounded-lg bg-niebla px-4 py-6 text-center text-sm text-tinta-2">Agregá al menos un color y un talle para cargar las unidades.</p>
          )}
        </section>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-8">
        <section className={section} aria-labelledby="precios">
          <h2 id="precios" className={sectionTitle}>Precios</h2>
          <div className="mt-4 space-y-3">
            {[
              ["Minorista", retail, setRetail],
              ["Mayorista", wholesale, setWholesale],
            ].map(([label, value, set]) => (
              <label key={label as string} className="block">
                <span className="mb-1.5 block text-sm font-medium">{label as string}</span>
                <span className="relative block">
                  <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2">$</span>
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={value as string}
                    onChange={(e) => touch(set as (v: string) => void)(e.target.value)}
                    className={`${inputClass} pl-7 text-lg font-semibold`}
                  />
                </span>
              </label>
            ))}
            <p className={`text-sm ${w > r && r > 0 ? "text-error" : "text-tinta-2"}`} aria-live="polite">
              {w > r && r > 0
                ? "El mayorista es más caro que el minorista. ¿Está bien?"
                : discount !== null
                  ? `Mayorista ${discount}% más barato · se aplica desde el mínimo de prendas`
                  : "Cargá los dos precios en pesos, sin centavos."}
            </p>
            <label className="block border-t border-linea pt-3">
              <span className="mb-1.5 block text-sm font-medium">
                Costo <span className="font-normal text-tinta-2">· opcional, no se muestra en la tienda</span>
              </span>
              <span className="relative block">
                <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-tinta-2">$</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={cost}
                  onChange={(e) => touch(setCost)(e.target.value)}
                  className={`${inputClass} pl-7`}
                />
              </span>
            </label>
            {c !== null && r > 0 && w > 0 && (
              <p className={`text-sm ${c >= w ? "text-error" : "text-tinta-2"}`} aria-live="polite">
                {c >= w ? "El costo es igual o mayor al precio mayorista." : `Ganás ${gain(r, c)} por minorista y ${gain(w, c)} por mayorista.`}
              </p>
            )}
          </div>
        </section>

        <section className={section} aria-labelledby="organizar">
          <h2 id="organizar" className={sectionTitle}>Publicación</h2>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Categoría</span>
              <select value={categoryId} onChange={(e) => touch(setCategoryId)(e.target.value)} className={inputClass}>
                <option value="">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {[
              ["Visible en la tienda", "Si lo apagás, queda oculto pero no se borra.", active, setActive],
              ["Destacado en el inicio", "Aparece entre los primeros de la tienda.", featured, setFeatured],
            ].map(([label, hint, on, set]) => (
              <label key={label as string} className="flex cursor-pointer items-start justify-between gap-4">
                <span>
                  <span className="block text-sm font-medium">{label as string}</span>
                  <span className="block text-xs text-tinta-2">{hint as string}</span>
                </span>
                <input type="checkbox" role="switch" checked={on as boolean} onChange={(e) => touch(set as (v: boolean) => void)(e.target.checked)} className="peer sr-only" />
                <span
                  aria-hidden
                  className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-dia transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgb(20_26_26/0.25)] after:transition-transform peer-checked:bg-noche peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-flor-fuerte"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="space-y-3 rounded-2xl bg-noche p-5 text-noche-texto">
          <p className="text-sm">
            {newCombos.length > 0 ? (
              <>
                <span className="font-semibold text-white">{newCombos.length}</span> {newCombos.length === 1 ? "variante nueva" : "variantes nuevas"} ·{" "}
                <span className="font-semibold text-white">{newUnits}</span> unidades
              </>
            ) : (
              <>
                {existing.length} {existing.length === 1 ? "variante" : "variantes"} · {photos.length} {photos.length === 1 ? "foto" : "fotos"}
              </>
            )}
            {r > 0 && <span className="block text-noche-tenue">Minorista {formatARS(r)}</span>}
          </p>
          <button type="submit" disabled={saving || uploading} className={`${primaryButton} w-full !bg-white py-3 !text-noche hover:!bg-niebla disabled:!bg-noche-2 disabled:!text-noche-tenue`}>
            {saving ? "Guardando…" : uploading ? "Esperando las fotos…" : product.isNew ? "Crear producto" : "Guardar cambios"}
          </button>
          {dirty && !saving && <p className="text-center text-xs text-noche-tenue">Hay cambios sin guardar</p>}
        </div>
        <Feedback state={state} />
      </aside>
    </form>
  );
}
