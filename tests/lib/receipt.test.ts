import { describe, expect, it } from "vitest";
import { receiptText, receiptWhatsappUrl, type Receipt } from "@/lib/receipt";

const base: Receipt = {
  storeName: "Alba",
  number: 1008,
  createdAt: "2026-12-19T15:30:00Z",
  branch: "Principal",
  seller: "Lucía",
  customer: null,
  priceType: "minorista",
  paymentMethod: "efectivo",
  items: [{ productName: "Carla", color: "Negro", size: "M", quantity: 2, unitPrice: 130000 }],
  subtotal: 260000,
  discount: 0,
  shipping: 0,
  total: 260000,
};

describe("receipt", () => {
  it("lists the line total and skips subtotal when nothing changes it", () => {
    const t = receiptText(base);
    expect(t).toContain("Ticket #1008");
    expect(t).toContain("2 x Carla (Negro, M): $");
    expect(t).not.toContain("Subtotal");
    expect(t).toContain("Pagado en efectivo");
  });

  it("shows subtotal and discount when there is one", () => {
    const t = receiptText({ ...base, discount: 26000, total: 234000 });
    expect(t).toContain("Subtotal");
    expect(t).toMatch(/Descuento: -\$/);
  });

  it("links to the customer's chat, or lets WhatsApp pick one", () => {
    expect(receiptWhatsappUrl("5491123456789", "hola y chau")).toBe("https://wa.me/5491123456789?text=hola%20y%20chau");
    expect(receiptWhatsappUrl(null, "x")).toBe("https://wa.me/?text=x");
  });
});
