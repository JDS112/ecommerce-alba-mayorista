import { describe, it, expect } from "vitest";
import { needsNote, stockDelta, STOCK_REASONS } from "@/lib/stock";

describe("stockDelta", () => {
  it("adds on ingreso and removes on salida", () => {
    expect(stockDelta("in", 5, 12)).toBe(5);
    expect(stockDelta("out", 3, 12)).toBe(-3);
  });
  it("conteo moves the stock to the counted number", () => {
    expect(stockDelta("count", 9, 12)).toBe(-3);
    expect(stockDelta("count", 12, 12)).toBe(0);
    expect(stockDelta("count", 0, 4)).toBe(-4);
  });
});

describe("needsNote", () => {
  it("asks for a note only on the open-ended reasons", () => {
    expect(needsNote("Otro ingreso")).toBe(true);
    expect(needsNote("Otra salida")).toBe(true);
    expect(STOCK_REASONS.in.filter(needsNote)).toEqual(["Otro ingreso"]);
    expect(needsNote("Llegó mercadería")).toBe(false);
  });
});
