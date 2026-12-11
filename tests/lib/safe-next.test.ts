import { describe, it, expect } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps local paths", () => {
    expect(safeNext("/admin")).toBe("/admin");
    expect(safeNext("/checkout?x=1")).toBe("/checkout?x=1");
  });
  it("rejects external or odd targets", () => {
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined]) {
      expect(safeNext(bad as string | null)).toBe("/cuenta");
    }
  });
});
