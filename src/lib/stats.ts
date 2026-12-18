export type StatOrder = {
  created_at: string;
  origin: "web" | "local";
  price_type: string;
  subtotal: number;
  discount: number;
  /** subtotal + shipping − discount */
  total: number;
  /** Who rang it up (counter sales); null for web orders and sales before 0007_staff. */
  seller_id: string | null;
  /** Branch of a counter sale (0016_branches); null for web orders. */
  branch_id: string | null;
  order_items: { product_name: string; quantity: number; unit_price: number; unit_cost: number | null }[];
};

export type DayTotal = { day: string; web: number; local: number };
export type Seller = { name: string; pieces: number; amount: number };
export type Split = { pieces: number; amount: number };
export type SellerTotal = { id: string; amount: number; sales: number };
/** Profit over orders whose every item has a cost (discount included, shipping left out); `missing` counts orders left out. */
export type Profit = { sales: number; profit: number; missing: number };
export type Stats = {
  days: number;
  daily: DayTotal[];
  total: number;
  prevTotal: number;
  orders: number;
  pieces: number;
  top: Seller[];
  mayorista: Split;
  minorista: Split;
  /** Counter sales per seller, biggest first. */
  bySeller: SellerTotal[];
  /** Counter sales per branch, biggest first. */
  byBranch: SellerTotal[];
  /** heat[weekday 0=lunes][hour 0–23] = orders */
  heat: number[][];
  profit: Profit;
};

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

// Argentina is UTC-3 all year: shift once, then read UTC fields.
const ar = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000);
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** First instant (ISO) of the window that holds this period and the one before it, for the comparison. */
export function statsFrom(days: number, now = new Date()) {
  const today = dayKey(ar(now.toISOString()));
  return new Date(new Date(`${today}T00:00:00-03:00`).getTime() - (2 * days - 1) * 86_400_000).toISOString();
}

/** Sales per day (web/local), totals vs the previous period, best sellers, wholesale split and weekday×hour heat. Cancelled orders must already be excluded. */
export function buildStats(orders: StatOrder[], days: number, now = new Date()): Stats {
  const todayMs = new Date(`${dayKey(ar(now.toISOString()))}T00:00:00Z`).getTime();
  const daily: DayTotal[] = Array.from({ length: days }, (_, i) => ({ day: dayKey(new Date(todayMs - (days - 1 - i) * 86_400_000)), web: 0, local: 0 }));
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const firstDay = daily[0].day;
  const prevFirstDay = dayKey(new Date(todayMs - (2 * days - 1) * 86_400_000));
  const sellers = new Map<string, Seller>();
  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const mayorista = { pieces: 0, amount: 0 };
  const minorista = { pieces: 0, amount: 0 };
  const sellerMap = new Map<string, SellerTotal>();
  const branchMap = new Map<string, SellerTotal>();
  let total = 0;
  let prevTotal = 0;
  let count = 0;
  let pieces = 0;
  const profit: Profit = { sales: 0, profit: 0, missing: 0 };

  for (const o of orders) {
    const d = ar(o.created_at);
    const amount = o.total;
    const slot = byDay.get(dayKey(d));
    if (!slot) {
      if (dayKey(d) < firstDay && dayKey(d) >= prevFirstDay) prevTotal += amount;
      continue;
    }
    slot[o.origin === "web" ? "web" : "local"] += amount;
    total += amount;
    count++;
    if (o.origin === "local" && o.branch_id) {
      const b = branchMap.get(o.branch_id) ?? { id: o.branch_id, amount: 0, sales: 0 };
      b.amount += amount;
      b.sales++;
      branchMap.set(o.branch_id, b);
    }
    if (o.origin === "local" && o.seller_id) {
      const s = sellerMap.get(o.seller_id) ?? { id: o.seller_id, amount: 0, sales: 0 };
      s.amount += amount;
      s.sales++;
      sellerMap.set(o.seller_id, s);
    }
    heat[(d.getUTCDay() + 6) % 7][d.getUTCHours()]++;
    const qty = o.order_items.reduce((n, i) => n + i.quantity, 0);
    pieces += qty;
    const split = o.price_type === "mayorista" ? mayorista : minorista;
    split.pieces += qty;
    split.amount += o.subtotal - o.discount;
    if (o.order_items.every((i) => i.unit_cost != null)) {
      profit.sales += o.subtotal - o.discount;
      profit.profit += o.subtotal - o.discount - o.order_items.reduce((n, i) => n + i.quantity * (i.unit_cost ?? 0), 0);
    } else profit.missing++;
    for (const it of o.order_items) {
      const s = sellers.get(it.product_name) ?? { name: it.product_name, pieces: 0, amount: 0 };
      s.pieces += it.quantity;
      s.amount += it.quantity * it.unit_price;
      sellers.set(it.product_name, s);
    }
  }

  const top = [...sellers.values()].sort((a, b) => b.pieces - a.pieces || b.amount - a.amount).slice(0, 8);
  const bySeller = [...sellerMap.values()].sort((a, b) => b.amount - a.amount);
  const byBranch = [...branchMap.values()].sort((a, b) => b.amount - a.amount);
  return { days, daily, total, prevTotal, orders: count, pieces, top, mayorista, minorista, bySeller, byBranch, heat, profit };
}
