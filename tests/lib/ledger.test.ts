import { describe, it, expect } from "vitest";
import { balanceOf, ledger } from "@/lib/ledger";

const o = (id: string, at: string, total: number, status = "entregado") => ({ id, number: 1000 + Number(id), status, created_at: at, total });
const p = (id: string, at: string, amount: number, order_id: string | null = null) => ({ id, created_at: at, amount, method: "efectivo", order_id, note: null });

describe("cuenta corriente", () => {
  const orders = [o("1", "2026-12-01T10:00:00Z", 10000), o("2", "2026-12-05T10:00:00Z", 6000), o("3", "2026-12-06T10:00:00Z", 9999, "nuevo"), o("4", "2026-12-07T10:00:00Z", 5000, "cancelado")];
  const payments = [p("a", "2026-12-01T10:00:00Z", 4000, "1"), p("b", "2026-12-10T10:00:00Z", 7000)];

  it("owes orders that count minus every payment", () => {
    expect(balanceOf(orders, payments)).toBe(16000 - 11000);
    expect(balanceOf([], [p("x", "2026-12-01T00:00:00Z", 500)])).toBe(-500); // saldo a favor
  });

  it("lists movements newest first with the running balance", () => {
    expect(ledger(orders, payments).map((e) => [e.kind, e.amount, e.balance])).toEqual([
      ["pago", -7000, 5000],
      ["pedido", 6000, 12000],
      ["pago", -4000, 6000], // same instant as order 1: the order goes first
      ["pedido", 10000, 10000],
    ]);
  });
});
