import { describe, expect, it } from "vitest";
import { step, typeahead } from "@/components/admin/Select";

const opts = [
  { value: "a", label: "Centro" },
  { value: "b", label: "Norte", disabled: true },
  { value: "c", label: "Nuevo Sur" },
  { value: "d", label: "Oeste" },
];

describe("Select keyboard helpers", () => {
  it("step skips disabled options and stops at the ends", () => {
    expect(step(opts, 0, 1)).toBe(2);
    expect(step(opts, 2, -1)).toBe(0);
    expect(step(opts, 3, 1)).toBe(3);
    expect(step(opts, -1, 1)).toBe(0);
    expect(step(opts, opts.length, -1)).toBe(3);
  });

  it("typeahead finds the next enabled match and wraps", () => {
    expect(typeahead(opts, 0, "n")).toBe(2);
    expect(typeahead(opts, 3, "c")).toBe(0);
    expect(typeahead(opts, -1, "NUE")).toBe(2);
    expect(typeahead(opts, -2, "ce")).toBe(0);
    expect(typeahead(opts, 0, "x")).toBe(-1);
  });
});
