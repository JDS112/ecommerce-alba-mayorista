import { describe, it, expect } from "vitest";
import { isCategoryImagePath, isProductImagePath, isStoreImagePath } from "@/lib/upload-path";

const P = "0b3c1a52-6f1e-4b8a-9a55-1c2d3e4f5a6b";

describe("isProductImagePath", () => {
  it("accepts files generated for this product", () => {
    expect(isProductImagePath(P, `${P}/1f0e2d3c-4b5a-4968-8776-655443322110.jpg`)).toBe(true);
  });
  it("rejects other products, traversal and odd names", () => {
    expect(isProductImagePath(P, `other/${"a".repeat(36)}.jpg`)).toBe(false);
    expect(isProductImagePath(P, `${P}/../x.jpg`)).toBe(false);
    expect(isProductImagePath(P, `${P}/foo.exe`)).toBe(false);
  });
});

describe("category photo paths", () => {
  const F = "1f0e2d3c-4b5a-4968-8776-655443322110.webp";
  it("accepts a category's own upload and rejects another category's", () => {
    expect(isCategoryImagePath(P, `categorias/${P}/${F}`)).toBe(true);
    expect(isCategoryImagePath(P, `categorias/${F.slice(0, 36)}/${F}`)).toBe(false);
    expect(isCategoryImagePath(P, `${P}/${F}`)).toBe(false);
  });
  it("lets a category reuse any product or category photo, nothing else", () => {
    expect(isStoreImagePath(`${P}/${F}`)).toBe(true);
    expect(isStoreImagePath(`categorias/${P}/${F}`)).toBe(true);
    expect(isStoreImagePath(`../${P}/${F}`)).toBe(false);
    expect(isStoreImagePath(`otros/${P}/${F}`)).toBe(false);
    expect(isStoreImagePath(`libreria/${F}`)).toBe(true);
    expect(isStoreImagePath(`libreria/x/${F}`)).toBe(false);
  });
});
