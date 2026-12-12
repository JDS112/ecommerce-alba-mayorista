import { describe, it, expect } from "vitest";
import { fitWithin, needsShrink } from "@/lib/shrink-image";

describe("fitWithin", () => {
  it("keeps aspect ratio with the long side at the limit", () => {
    expect(fitWithin(3000, 4500, 2400)).toEqual({ width: 1600, height: 2400 });
    expect(fitWithin(4000, 3000, 2400)).toEqual({ width: 2400, height: 1800 });
  });
  it("never upscales", () => {
    expect(fitWithin(800, 1000, 2400)).toEqual({ width: 800, height: 1000 });
  });
});

describe("needsShrink", () => {
  it("re-encodes anything near 1 MB, and every PNG or unsupported format", () => {
    expect(needsShrink({ size: 1024 * 1024, type: "image/jpeg" })).toBe(true);
    expect(needsShrink({ size: 200_000, type: "image/png" })).toBe(true);
    expect(needsShrink({ size: 200_000, type: "image/gif" })).toBe(true);
  });
  it("leaves light JPEG and WEBP files alone", () => {
    expect(needsShrink({ size: 200_000, type: "image/jpeg" })).toBe(false);
    expect(needsShrink({ size: 800_000, type: "image/webp" })).toBe(false);
  });
});
