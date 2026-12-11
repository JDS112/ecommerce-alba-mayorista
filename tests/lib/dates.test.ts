import { describe, it, expect } from "vitest";
import { startOfTodayAR } from "@/lib/dates";

describe("startOfTodayAR", () => {
  it("uses the Argentine calendar day", () => {
    // 01:30 UTC on Dec 12 is still Dec 11 22:30 in Argentina.
    expect(startOfTodayAR(new Date("2026-12-12T01:30:00Z"))).toBe("2026-12-11T03:00:00.000Z");
    expect(startOfTodayAR(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-12T03:00:00.000Z");
  });
});
