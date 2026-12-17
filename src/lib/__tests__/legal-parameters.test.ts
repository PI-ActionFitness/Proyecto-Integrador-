import { describe, expect, it } from "vitest";
import {
  formatMultiplier,
  getLegalParameters,
  getPeriodSundayHolidayMultiplier,
  getSundayHolidayMultiplier,
  legalYearOf,
} from "../legal-parameters";

describe("getLegalParameters", () => {
  it("2026: SMMLV, auxilio y tope vigentes", () => {
    expect(getLegalParameters(2026)).toEqual({
      year: 2026,
      smmlv: 1_750_905,
      transportAllowance: 249_095,
      transportThreshold: 3_501_810,
      dailyTransportAllowance: 8303.17,
      isOfficial: true,
    });
  });

  it("2027: acuerdo tripartito (+10,1 % y +18,13 %)", () => {
    expect(getLegalParameters(2027)).toEqual({
      year: 2027,
      smmlv: 1_927_746,
      transportAllowance: 294_254,
      transportThreshold: 3_855_492,
      dailyTransportAllowance: 9808.47,
      isOfficial: true,
    });
  });

  it("sin año usa 2026 para no cambiar el comportamiento previo", () => {
    expect(getLegalParameters().smmlv).toBe(1_750_905);
  });

  it("años sin cargar usan el más cercano y quedan marcados como no oficiales", () => {
    expect(getLegalParameters(2028)).toMatchObject({
      smmlv: 1_927_746,
      isOfficial: false,
    });
    expect(getLegalParameters(2024)).toMatchObject({
      smmlv: 1_750_905,
      isOfficial: false,
    });
  });
});

describe("getSundayHolidayMultiplier", () => {
  it("1.90x hasta el 30 de junio de 2027 y 2.00x desde el 1 de julio", () => {
    expect(getSundayHolidayMultiplier("2026-12-20")).toBe(1.9);
    expect(getSundayHolidayMultiplier("2027-06-30")).toBe(1.9);
    expect(getSundayHolidayMultiplier("2027-07-01")).toBe(2.0);
    expect(
      getSundayHolidayMultiplier(new Date("2027-07-04T00:00:00.000Z")),
    ).toBe(2.0);
    expect(getSundayHolidayMultiplier("2027-07-04T00:00:00.000Z")).toBe(2.0);
  });

  it("sin fecha conserva 1.90x", () => {
    expect(getSundayHolidayMultiplier()).toBe(1.9);
    expect(getSundayHolidayMultiplier(null)).toBe(1.9);
  });

  it("por periodo usa el día 1 del mes", () => {
    expect(getPeriodSundayHolidayMultiplier(2027, 6)).toBe(1.9);
    expect(getPeriodSundayHolidayMultiplier(2027, 7)).toBe(2.0);
  });
});

describe("utilidades", () => {
  it("año legal de una fecha y formato del multiplicador", () => {
    expect(legalYearOf("2027-01-01")).toBe(2027);
    expect(legalYearOf(new Date("2026-12-31T23:00:00.000Z"))).toBe(2026);
    expect(formatMultiplier(1.9)).toBe("1.90x");
    expect(formatMultiplier(2)).toBe("2.00x");
  });
});
