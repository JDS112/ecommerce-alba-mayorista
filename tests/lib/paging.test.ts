import { describe, expect, it } from "vitest";
import { pageParam, pageSlice } from "@/lib/paging";

describe("paging", () => {
  it("reads only whole pages from 1 up", () => {
    expect(pageParam("3")).toBe(3);
    for (const bad of [undefined, "", "0", "-2", "1.5", "abc", ["2"], "1e400"]) expect(pageParam(bad)).toBe(1);
  });

  it("slices one page", () => {
    const rows = Array.from({ length: 7 }, (_, i) => i);
    expect(pageSlice(rows, 1, 3)).toEqual([0, 1, 2]);
    expect(pageSlice(rows, 3, 3)).toEqual([6]);
    expect(pageSlice(rows, 4, 3)).toEqual([]);
  });
});
