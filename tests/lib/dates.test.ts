import { describe, it, expect } from "vitest";
import { startOfTodayAR } from "@/lib/dates";

describe("startOfTodayAR", () => {
  it("uses the Argentine calendar day", () => {
    // 01:30 UTC on Dec 12 is still Dec 11 22:30 in Argentina.
    expect(startOfTodayAR(new Date("2026-12-12T01:30:00Z"))).toBe("2026-12-11T03:00:00.000Z");
    expect(startOfTodayAR(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-12T03:00:00.000Z");
  });
});

import { minutesOfDayAR, hoursAgo } from "@/lib/dates";

describe("minutesOfDayAR", () => {
  it("returns minutes since Argentine midnight", () => {
    expect(minutesOfDayAR("2026-12-12T01:30:00Z")).toBe(22 * 60 + 30); // 22:30 AR the day before
    expect(minutesOfDayAR("2026-12-11T03:00:00Z")).toBe(0);
  });
});

describe("hoursAgo", () => {
  it("says minutes, hours or days in Spanish", () => {
    const now = new Date("2026-12-11T20:00:00Z");
    expect(hoursAgo("2026-12-11T19:40:00Z", now)).toBe("hace 20 min");
    expect(hoursAgo("2026-12-11T07:00:00Z", now)).toBe("hace 13 h");
    expect(hoursAgo("2026-12-09T20:00:00Z", now)).toBe("hace 2 días");
    expect(hoursAgo("2026-12-11T19:59:50Z", now)).toBe("recién");
  });
});
