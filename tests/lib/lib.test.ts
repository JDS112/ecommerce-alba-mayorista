import { describe, it, expect } from "vitest";
import { discountAmount, priceCart, type CartLine } from "@/lib/pricing";
import { normalizePhone, isValidPhone } from "@/lib/phone";
import { formatARS } from "@/lib/format";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";
import { orderErrorMessage } from "@/lib/db-errors";

const line = (variantId: string, quantity: number): CartLine => ({
  variantId,
  productId: "p",
  productName: "Remera",
  slug: "remera",
  image: null,
  color: "Negro",
  size: "M",
  quantity,
  priceRetail: 10000,
  priceWholesale: 7000,
});

describe("priceCart", () => {
  it("11 units is retail and 1 missing", () => {
    const r = priceCart([line("a", 5), line("b", 6)], 12);
    expect(r).toMatchObject({ priceType: "minorista", totalQty: 11, missingForWholesale: 1, subtotal: 110000 });
    expect(r.lines[0]).toMatchObject({ unitPrice: 10000, lineTotal: 50000 });
  });
  it("12 units is wholesale with 0 missing", () => {
    const r = priceCart([line("a", 12)], 12);
    expect(r).toMatchObject({ priceType: "mayorista", missingForWholesale: 0, subtotal: 84000 });
  });
  it("empty cart totals 0", () => {
    expect(priceCart([], 12)).toMatchObject({ subtotal: 0, totalQty: 0, priceType: "minorista", missingForWholesale: 12 });
  });
});

describe("phone", () => {
  it("normalizes to digits", () => {
    expect(normalizePhone("+54 9 11 2345-6789")).toBe("5491123456789");
  });
  it("canonicalizes Argentine mobiles to 549 + 10 digits", () => {
    for (const raw of ["+54 9 11 2345-6789", "11 2345-6789", "011 15 2345-6789", "54 11 2345 6789", "5491123456789"]) {
      expect(normalizePhone(raw), raw).toBe("5491123456789");
    }
    expect(normalizePhone("0351 15 456-7890")).toBe("5493514567890");
    expect(normalizePhone("2954 15 41-2345")).toBe("5492954412345");
  });
  it("validates length", () => {
    expect(isValidPhone("123")).toBe(false);
    expect(isValidPhone("11 2345-6789")).toBe(true);
    expect(isValidPhone("1".repeat(16))).toBe(false);
  });
});

describe("formatARS", () => {
  it("formats without decimals", () => {
    expect(formatARS(84000)).toMatch(/84\.000/);
    expect(formatARS(84000)).not.toMatch(/,/);
  });
});

describe("whatsapp", () => {
  const order = {
    number: 1001,
    customerName: "Ana",
    priceType: "mayorista" as const,
    items: [{ productName: "Remera", color: "Negro", size: "M", quantity: 12, unitPrice: 7000 }],
    subtotal: 84000,
    deliveryMethod: "envio" as const,
  };
  it("buildOrderMessage includes number and lines, notes only when present", () => {
    const m = buildOrderMessage(order);
    expect(m).toContain("#1001");
    expect(m).toContain("Soy Ana");
    expect(m).toContain("12 x Remera (Negro, M)");
    expect(m).toContain("Precio mayorista");
    expect(m).toContain("Entrega: Envío");
    expect(m).not.toContain("Notas");
    expect(buildOrderMessage({ ...order, notes: "Timbre 2B" })).toContain("Notas: Timbre 2B");
  });
  it("whatsappUrl encodes special characters", () => {
    const text = "Hola & # ñ 👕\nlínea 2";
    const url = whatsappUrl("+54 9 11 2345-6789", text);
    expect(url.startsWith("https://wa.me/5491123456789?text=")).toBe(true);
    expect(decodeURIComponent(new URL(url).searchParams.get("text") ?? "")).toBe(text);
    expect(new URL(url).searchParams.get("text")).toBe(text);
  });
});

describe("orderErrorMessage", () => {
  const names = { v1: "Remera (Negro, M)" };
  it("maps stock error with variant name", () => {
    expect(orderErrorMessage({ message: "SIN_STOCK:v1" }, names)).toBe("Sin stock suficiente: Remera (Negro, M)");
  });
  it("maps inactive product", () => {
    expect(orderErrorMessage({ message: "PRODUCTO_INACTIVO:v1" }, names)).toBe("Ya no está disponible: Remera (Negro, M)");
  });
  it("maps quantity errors", () => {
    expect(orderErrorMessage({ message: "CANTIDAD_INVALIDA" }, names)).toBe("Revisá las cantidades del carrito");
    expect(orderErrorMessage({ message: "CARRITO_VACIO" }, names)).toBe("Revisá las cantidades del carrito");
  });
  it("falls back to generic", () => {
    expect(orderErrorMessage({ message: "boom" }, names)).toBe("No pudimos registrar el pedido. Probá de nuevo.");
    expect(orderErrorMessage({ message: "SIN_STOCK:unknown" }, names)).toBe("Sin stock suficiente: una de las prendas");
  });
});

describe("discountAmount", () => {
  it("percent rounds like the database and caps at 100", () => {
    expect(discountAmount("porcentaje", "15", 20000)).toBe(3000);
    expect(discountAmount("porcentaje", "12,5", 999)).toBe(125);
    expect(discountAmount("porcentaje", "101", 1000)).toBeNull();
  });
  it("amount must be whole pesos within the subtotal; empty means none", () => {
    expect(discountAmount("monto", "2500", 20000)).toBe(2500);
    expect(discountAmount("monto", "20001", 20000)).toBeNull();
    expect(discountAmount("monto", "10.5", 20000)).toBeNull();
    expect(discountAmount("monto", "", 20000)).toBe(0);
  });
});
