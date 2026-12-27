import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Únicos sitios permitidos: el empleador legal de los desprendibles y Excel vive en payroll-employer.ts.
const ALLOWED = ["payroll-employer.ts", "brand.test.ts"];
const OLD_BRAND = /action[ _-]?fitness/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(ts|tsx|css)$/.test(file) && !ALLOWED.some((name) => file.endsWith(name)))
    .map((file) => join(dir, file));
}

describe("marca", () => {
  it("el código solo nombra a Nomiflex", () => {
    const found = sourceFiles("src").filter((file) => OLD_BRAND.test(readFileSync(file, "utf8")));
    expect(found).toEqual([]);
  });
});
