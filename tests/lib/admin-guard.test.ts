import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? pages(p) : f === "page.tsx" ? [p] : [];
  });
}

describe("admin pages", () => {
  it("every admin page calls requireAdmin or requireStaff itself (layout checks don't guard page segments)", () => {
    const missing = pages("src/app/admin").filter((p) => !/await require(Admin|Staff)\(\)/.test(readFileSync(p, "utf8")));
    expect(missing).toEqual([]);
  });
});
