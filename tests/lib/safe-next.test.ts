import { describe, it, expect } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("keeps local paths", () => {
    expect(safeNext("/admin")).toBe("/admin");
    expect(safeNext("/checkout?x=1")).toBe("/checkout?x=1");
  });
  it("rejects external or odd targets", () => {
    const bad = [
      "//evil.com",
      "https://evil.com",
      "/\\evil.com",
      "javascript:alert(1)",
      "/\t/evil.com", // URL parser strips tabs/newlines -> //evil.com
      "/\n/evil.com",
      "/\r/evil.com",
      "/ok\\evil",
      "",
      null,
      undefined,
    ];
    for (const b of bad) expect(safeNext(b), JSON.stringify(b)).toBe("/cuenta");
  });
});
