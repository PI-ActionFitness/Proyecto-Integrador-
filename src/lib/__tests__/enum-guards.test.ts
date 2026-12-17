import { describe, expect, it } from "vitest";
import { isRole, isShiftType } from "../enum-guards";

describe("enum guards", () => {
  it("aceptan solo valores del enum", () => {
    expect(isRole("COACH_PRO")).toBe(true);
    expect(isRole("coach")).toBe(false);
    expect(isRole(undefined)).toBe(false);
    expect(isShiftType("PARTIDO")).toBe(true);
    expect(isShiftType("NOCHE")).toBe(false);
  });
});
