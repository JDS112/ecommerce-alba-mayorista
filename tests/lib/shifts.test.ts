import { describe, it, expect } from "vitest";
import { buildWeek, cellTimes, durationLabel, hoursLabel, isDay, mondayOf, shortHour, todayAR, weekdayOf, type Cell } from "@/lib/shifts";

const HOURS = { weekday_open: "08:00", weekday_close: "17:00", saturday_open: "08:00", saturday_close: "15:00", sundays: false, sunday_open: "09:00", sunday_close: "13:00" };
const change = (day: string, works: boolean, arrived_at: string | null = null, left_at: string | null = null, note: string | null = null) => ({ day, user_id: "lucia", works, arrived_at, left_at, note });

describe("shifts", () => {
  it("finds the Monday and weekday of a date", () => {
    expect(mondayOf("2026-12-14")).toBe("2026-12-14"); // lunes
    expect(mondayOf("2026-12-19")).toBe("2026-12-14"); // sábado
    expect(mondayOf("2026-12-20")).toBe("2026-12-14"); // domingo
    expect(weekdayOf("2026-12-19")).toBe(5);
    expect(todayAR(new Date("2026-12-15T02:00:00Z"))).toBe("2026-12-14");
  });

  it("formats opening hours and durations", () => {
    expect(shortHour("08:00")).toBe("8");
    expect(shortHour("13:30")).toBe("13:30");
    expect(hoursLabel({ ...HOURS, saturday_close: "13:30" })).toBe("Lunes a viernes de 8 a 17, sábados de 8 a 13:30");
    expect(hoursLabel({ ...HOURS, sundays: true })).toBe("Lunes a viernes de 8 a 17, sábados de 8 a 15, domingos de 9 a 13");
    expect([0, 45, 60, 90, 2400].map(durationLabel)).toEqual(["0 h", "45 min", "1 h", "1:30 h", "40 h"]);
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
        { user_id: "lucia", weekday: 6 },
      ],
      [change("2026-12-14", true, null, "13:00:00", "médico"), change("2026-12-15", false), change("2026-12-19", true, null, null, "cubre a Carla")],
      HOURS,
    );
    expect(week.days.map((d) => d.hours.to)).toEqual(["17:00", "17:00", "17:00", "17:00", "17:00", "15:00"]); // no Sunday
    const [mon, tue, wed, , , sat] = week.rows[0].cells;
    expect(mon).toMatchObject({ works: true, changed: true, arrivedAt: null, leftAt: "13:00", note: "médico" });
    expect(tue).toMatchObject({ works: false, inTemplate: true, changed: true });
    expect(wed).toMatchObject({ works: false, inTemplate: false, changed: false });
    expect(sat).toMatchObject({ works: true, inTemplate: false, changed: true, leftAt: null });
    // lunes 8–13 (5 h, 4 h antes) + sábado 8–15 (7 h)
    expect(week.rows[0].total).toEqual({ worked: 12 * 60, extra: 0, short: 4 * 60 });
  });

  it("adds Sunday when the shop opens", () => {
    const week = buildWeek([{ id: "lucia" }], "2026-12-14", [{ user_id: "lucia", weekday: 6 }], [], { ...HOURS, sundays: true });
    expect(week.days.at(-1)).toMatchObject({ day: "2026-12-20", label: "Domingo", hours: { from: "09:00", to: "13:00" } });
    expect(week.rows[0].cells.at(-1)?.works).toBe(true);
    expect(week.rows[0].total.worked).toBe(4 * 60);
  });

  it("counts late arrivals and overtime", () => {
    const cell = (arrivedAt: string | null, leftAt: string | null): Cell => ({ day: "2026-12-14", works: true, inTemplate: true, changed: true, arrivedAt, leftAt, note: null });
    const shop = { from: "08:00", to: "17:00" };
    expect(cellTimes(cell("09:30", null), shop)).toMatchObject({ from: "09:30", to: "17:00", worked: 450, late: 90, extra: 0 });
    expect(cellTimes(cell(null, "19:00"), shop)).toMatchObject({ worked: 660, extra: 120, late: 0, early: 0 });
    expect(cellTimes(cell("07:00", "16:00"), shop)).toMatchObject({ worked: 540, extra: 60, early: 60 });
    expect(cellTimes({ ...cell(null, null), works: false }, shop).worked).toBe(0);
  });
});
