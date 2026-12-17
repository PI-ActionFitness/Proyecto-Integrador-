import { describe, expect, it } from "vitest";
import { colombiaYearMonth, todayInColombia } from "../colombia-time";
import { currentLegalYear } from "../legal-parameters";

describe("todayInColombia", () => {
  it("de noche en Colombia sigue siendo el mismo día aunque en UTC ya sea mañana", () => {
    expect(todayInColombia(new Date("2026-12-18T02:00:00.000Z"))).toBe(
      "2026-12-17",
    ); // 21:00 en Bogotá
  });

  it("cambia de día a la medianoche de Bogotá (05:00 UTC)", () => {
    expect(todayInColombia(new Date("2026-12-17T04:59:59.000Z"))).toBe(
      "2026-12-16",
    );
    expect(todayInColombia(new Date("2026-12-17T05:00:00.000Z"))).toBe(
      "2026-12-17",
    );
  });
});

describe("año y mes en Colombia", () => {
  it("la noche del 31 de diciembre aún es el año en curso", () => {
    const newYearsEveNight = new Date("2027-01-01T03:00:00.000Z"); // 22:00 del 31-12-2026 en Bogotá
    expect(colombiaYearMonth(newYearsEveNight)).toEqual({
      year: 2026,
      month: 12,
    });
    expect(currentLegalYear(newYearsEveNight)).toBe(2026);
  });
});
