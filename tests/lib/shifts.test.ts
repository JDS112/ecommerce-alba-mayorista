import { describe, it, expect } from "vitest";
import { buildWeek, isDay, mondayOf, todayAR, weekdayOf } from "@/lib/shifts";

describe("shifts", () => {
  it("finds the Monday and weekday of a date", () => {
    expect(mondayOf("2026-12-14")).toBe("2026-12-14"); // lunes
    expect(mondayOf("2026-12-19")).toBe("2026-12-14"); // sábado
    expect(mondayOf("2026-12-20")).toBe("2026-12-14"); // domingo
    expect(weekdayOf("2026-12-19")).toBe(5);
    expect(todayAR(new Date("2026-12-15T02:00:00Z"))).toBe("2026-12-14");
  });

  it("validates day strings", () => {
    expect(isDay("2026-12-14")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("14/12/2026")).toBe(false);
  });

  it("applies the fixed week, then the changes of each day", () => {
    const week = buildWeek(
      [{ id: "lucia" }],
      "2026-12-14",
      [
        { user_id: "lucia", weekday: 0 },
        { user_id: "lucia", weekday: 1 },
      ],
      [
        { day: "2026-12-14", user_id: "lucia", works: true, left_at: "13:00:00", note: "médico" },
        { day: "2026-12-15", user_id: "lucia", works: false, left_at: null, note: null },
        { day: "2026-12-19", user_id: "lucia", works: true, left_at: null, note: "cubre a Carla" },
      ],
    );
    expect(week.days.map((d) => d.hours.to)).toEqual(["17:00", "17:00", "17:00", "17:00", "17:00", "15:00"]);
    const [mon, tue, wed, , , sat] = week.rows[0].cells;
    expect(mon).toMatchObject({ works: true, changed: true, leftAt: "13:00", note: "médico" });
    expect(tue).toMatchObject({ works: false, inTemplate: true, changed: true });
    expect(wed).toMatchObject({ works: false, inTemplate: false, changed: false });
    expect(sat).toMatchObject({ works: true, inTemplate: false, changed: true, leftAt: null });
  });
});
