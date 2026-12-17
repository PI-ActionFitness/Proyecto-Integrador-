import { describe, expect, it } from "vitest";
import {
  buildPeriodTexts,
  computeSettlement,
  computeTransport,
  filterLogsByPeriod,
  parseMoneyInput,
  type SettlementInputs,
} from "../payslip-calculations";

describe("parseMoneyInput", () => {
  it.each([
    ["1.750.905", 1_750_905],
    ["$ 875,5", 875.5],
    ["124548", 124_548],
    ["", 0],
    ["abc", 0],
    [12, 12],
    [Number.NaN, 0],
  ])("%s → %s", (input, expected) => {
    expect(parseMoneyInput(input)).toBe(expected);
  });
});

describe("computeTransport", () => {
  it("prorratea a 8.303,17 por día hasta 2 SMMLV", () => {
    expect(computeTransport(1_750_905, "15")).toEqual({
      isEntitledToTransport: true,
      transportDays: 15,
      transportAllowance: 124_548,
    });
  });

  it("no aplica por encima de 2 SMMLV", () => {
    expect(computeTransport(3_800_000, "15").transportAllowance).toBe(0);
  });

  it("los días inválidos o negativos cuentan como cero", () => {
    expect(computeTransport(1_750_905, "-3").transportDays).toBe(0);
    expect(computeTransport(1_750_905, "abc").transportAllowance).toBe(0);
  });
});

describe("filterLogsByPeriod", () => {
  const logs = [
    { date: "2026-12-15T00:00:00.000Z" },
    { date: "2026-12-16T00:00:00.000Z" },
  ];
  it("separa las quincenas por día UTC y el mes completo incluye todo", () => {
    expect(filterLogsByPeriod(logs, "QUINCENA_1")).toHaveLength(1);
    expect(filterLogsByPeriod(logs, "QUINCENA_2")).toHaveLength(1);
    expect(filterLogsByPeriod(logs, "MES_COMPLETO")).toHaveLength(2);
  });
});

const base: SettlementInputs = {
  baseSalary: 1_750_905,
  periodType: "QUINCENA_1",
  basicSalaryInput: "875453",
  nightHoursInput: "0",
  supplementaryPayInput: "0",
  isManualSurchargeOverride: false,
  holidayPayInput: "0",
  holidayHoursInput: "0",
  transportAllowance: 124_548,
  transportDays: 15,
  mobilityAllowanceInput: "119278",
  auxilioMonta: "0",
  completarTurnoValue: "0",
  disabilityPay: "0",
  otherDeductions: "0",
};

describe("computeSettlement", () => {
  it("quincena sin novedades: transporte y movilidad fuera del IBC", () => {
    expect(computeSettlement(base)).toMatchObject({
      totalEarnings: 1_119_279,
      ibcBase: 875_453,
      healthContribution: 35_018,
      pensionContribution: 35_018,
      totalDeductions: 70_036,
      netPay: 1_049_243,
    });
  });

  it("el ajuste manual del recargo entra al IBC", () => {
    const result = computeSettlement({
      ...base,
      isManualSurchargeOverride: true,
      supplementaryPayInput: "50.000",
    });
    expect(result).toMatchObject({
      nightSurchargeNum: 50_000,
      totalEarnings: 1_169_279,
      ibcBase: 925_453,
      totalDeductions: 74_036,
      netPay: 1_095_243,
    });
  });

  it("el IBC no baja del SMMLV proporcional", () => {
    expect(
      computeSettlement({ ...base, basicSalaryInput: "100000" }).ibcBase,
    ).toBe(875_453);
  });

  it("sin mínimo legal cuando el salario es inferior al SMMLV", () => {
    expect(
      computeSettlement({
        ...base,
        baseSalary: 1_000_000,
        basicSalaryInput: "500000",
      }).ibcBase,
    ).toBe(500_000);
  });

  it("el neto nunca es negativo", () => {
    expect(
      computeSettlement({ ...base, otherDeductions: "5000000" }).netPay,
    ).toBe(0);
  });
});

describe("buildPeriodTexts", () => {
  const today = new Date("2026-12-17T15:00:00.000Z");
  it("arma etiquetas y fecha de liquidación por periodo", () => {
    expect(buildPeriodTexts("QUINCENA_1", 12, 2026, today)).toMatchObject({
      settlementDateStr: "15/12/2026",
      periodLabel: "Quincena 1 (01 al 15 de Diciembre 2026)",
    });
    expect(buildPeriodTexts("QUINCENA_2", 1, 2027, today)).toMatchObject({
      settlementDateStr: "30/01/2027",
      periodLabel: "Quincena 2 (16 al 30 de Enero 2027)",
    });
    expect(buildPeriodTexts("MES_COMPLETO", 13, 2027, today).periodLabel).toBe(
      "Mes Completo (01 al 30 de Mes 2027)",
    );
  });
});
