import { describe, it, expect } from "vitest";
import { annualRaiseBlockReason, annualRaiseFactor, computeSalaryAdjustments } from "../salary-adjustment";
import { getBaseSalaryByRole } from "../constants";

const SMMLV_2026 = 1_750_905;
const SMMLV_2027 = 1_927_746;

const employees = [
  { id: "aseador", baseSalary: 1_600_000 },
  { id: "coach", baseSalary: SMMLV_2026 },
  { id: "pro-bajo", baseSalary: 1_749_999 },
  { id: "pro", baseSalary: 2_200_000 },
];

describe("computeSalaryAdjustments", () => {
  it("floor 2026: sube solo a quienes están bajo el mínimo 2026", () => {
    const changes = computeSalaryAdjustments(employees, { mode: "floor", year: 2026 });
    expect(changes).toEqual([
      { id: "aseador", from: 1_600_000, to: SMMLV_2026 },
      { id: "pro-bajo", from: 1_749_999, to: SMMLV_2026 },
    ]);
  });

  it("annual 2027 tras el floor: el mínimo pasa al mínimo nuevo y el resto sube el mismo porcentaje", () => {
    const afterFloor = employees.map((e) => ({ ...e, baseSalary: Math.max(e.baseSalary, SMMLV_2026) }));
    const changes = computeSalaryAdjustments(afterFloor, { mode: "annual", year: 2027 });
    const byId = Object.fromEntries(changes.map((c) => [c.id, c.to]));
    expect(byId.aseador).toBe(SMMLV_2027);
    expect(byId.coach).toBe(SMMLV_2027);
    expect(byId["pro-bajo"]).toBe(SMMLV_2027);
    expect(byId.pro).toBe(Math.round(2_200_000 * (SMMLV_2027 / SMMLV_2026)));
  });

  it("annual nunca deja a nadie por debajo del mínimo nuevo", () => {
    const changes = computeSalaryAdjustments([{ id: "x", baseSalary: 1_000_000 }], { mode: "annual", year: 2027 });
    expect(changes[0].to).toBe(SMMLV_2027);
  });

  it("el factor anual es la variación del mínimo", () => {
    expect(annualRaiseFactor(2027)).toBeCloseTo(SMMLV_2027 / SMMLV_2026, 10);
  });
});

describe("salario por defecto de COACH_PRO", () => {
  it("2026: 2.200.000; 2027: escalado con el mínimo", () => {
    expect(getBaseSalaryByRole("COACH_PRO", 2026)).toBe(2_200_000);
    expect(getBaseSalaryByRole("COACH_PRO", 2027)).toBe(Math.round(2_200_000 * (SMMLV_2027 / SMMLV_2026)));
    expect(getBaseSalaryByRole("COACH", 2027)).toBe(SMMLV_2027);
  });
});

describe("annualRaiseBlockReason", () => {
  it("bloquea antes del 1 de enero y si ya se aplicó", () => {
    expect(annualRaiseBlockReason(2027, 2026, false)).toMatch(/1 de enero de 2027/);
    expect(annualRaiseBlockReason(2027, 2027, true)).toMatch(/ya fue aplicado/);
    expect(annualRaiseBlockReason(2027, 2027, false)).toBeNull();
  });
});
