import { describe, it, expect } from "vitest";
import { slugify, parseList } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases, strips accents and joins with dashes", () => {
    expect(slugify("  Buzo Cañón  Ñandú! ")).toBe("buzo-canon-nandu");
    expect(slugify("Jean Mom 2.0")).toBe("jean-mom-2-0");
  });
});

describe("parseList", () => {
  it("splits by comma, trims and dedupes", () => {
    expect(parseList(" Negro, Blanco ,,negro, Blanco")).toEqual(["Negro", "Blanco", "negro"]);
    expect(parseList("")).toEqual([]);
  });
});
