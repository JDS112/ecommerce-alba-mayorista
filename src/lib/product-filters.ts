export type ListProduct = {
  id: string;
  name: string;
  active: boolean;
  featured: boolean;
  price_retail: number;
  price_wholesale: number;
  created_at: string;
  category_id: string | null;
  variants: { stock: number; sku: string | null; color: string }[];
};

const ESTADOS = ["todos", "visibles", "ocultos", "destacados"] as const;
const STOCKS = ["todos", "con", "poco", "agotados"] as const;
const ORDENES = ["nombre", "recientes", "precio-asc", "precio-desc", "stock"] as const;

export type Filters = {
  q: string;
  categoria: string;
  estado: (typeof ESTADOS)[number];
  stock: (typeof STOCKS)[number];
  orden: (typeof ORDENES)[number];
};

const pick = <T extends readonly string[]>(options: T, value: unknown, fallback: T[number]): T[number] =>
  typeof value === "string" && (options as readonly string[]).includes(value) ? value : fallback;

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  return {
    q: typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "",
    categoria: typeof sp.categoria === "string" ? sp.categoria : "",
    estado: pick(ESTADOS, sp.estado, "todos"),
    stock: pick(STOCKS, sp.stock, "todos"),
    orden: pick(ORDENES, sp.orden, "nombre"),
  };
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const totalStock = (p: Pick<ListProduct, "variants">) => p.variants.reduce((n, v) => n + v.stock, 0);

export function filterProducts<P extends ListProduct>(rows: P[], f: Filters, lowThreshold: number): P[] {
  const q = fold(f.q);
  const out = rows.filter((p) => {
    if (q && ![p.name, ...p.variants.flatMap((v) => [v.sku ?? "", v.color])].some((s) => fold(s).includes(q))) return false;
    if (f.categoria === "sin" ? p.category_id !== null : f.categoria && p.category_id !== f.categoria) return false;
    if (f.estado === "visibles" && !p.active) return false;
    if (f.estado === "ocultos" && p.active) return false;
    if (f.estado === "destacados" && !p.featured) return false;
    const total = totalStock(p);
    if (f.stock === "con" && total === 0) return false;
    if (f.stock === "agotados" && total > 0) return false;
    if (f.stock === "poco" && !p.variants.some((v) => v.stock <= lowThreshold)) return false;
    return true;
  });
  const byName = (a: P, b: P) => a.name.localeCompare(b.name, "es");
  const sorters: Record<Filters["orden"], (a: P, b: P) => number> = {
    nombre: byName,
    recientes: (a, b) => b.created_at.localeCompare(a.created_at) || byName(a, b),
    "precio-asc": (a, b) => a.price_retail - b.price_retail || byName(a, b),
    "precio-desc": (a, b) => b.price_retail - a.price_retail || byName(a, b),
    stock: (a, b) => totalStock(a) - totalStock(b) || byName(a, b),
  };
  return out.sort(sorters[f.orden]);
}
