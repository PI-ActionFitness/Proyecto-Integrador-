import { describe, expect, it } from "vitest";
import {
  computePayrollRows,
  computePayrollTotals,
  filterLogsByQuincena,
  getQuincenaLabel,
  type QuincenaEmployee,
  type QuincenaWorkLog,
} from "../quincenal-calculations";
import { settlePeriod } from "@/lib/payroll";

const coach: QuincenaEmployee = {
  id: "c",
  name: "Coach",
  documentNumber: "1",
  role: "COACH",
  baseSalary: 1_750_905,
};
const asesor: QuincenaEmployee = {
  id: "a",
  name: "Asesora",
  documentNumber: "2",
  role: "ASESOR",
  baseSalary: 3_800_000,
};

function log(
  id: string,
  employeeId: string,
  date: string,
  startTime1: string,
  endTime1: string,
  isHoliday = false,
  isExtraDay = false,
): QuincenaWorkLog {
  return {
    id,
    employeeId,
    date,
    shiftType: "AM",
    startTime1,
    endTime1,
    authorizedBy: "Gerencia",
    hoursWorked: 0,
    isHoliday,
    isExtraDay,
    totalPayment: 0, // la liquidación ya no usa el valor bruto guardado
  };
}

// Q1 de diciembre 2026: PM entre semana, domingo dentro de la jornada, día con 2h extra y domingo como día extra.
const coachLogs = [
  log("1", "c", "2026-12-01T00:00:00.000Z", "13:00", "21:00"),
  log("2", "c", "2026-12-06T00:00:00.000Z", "07:00", "13:00", true),
  log("3", "c", "2026-12-09T00:00:00.000Z", "05:00", "15:00"),
  log("4", "c", "2026-12-13T00:00:00.000Z", "07:00", "13:00", true, true),
];

describe("getQuincenaLabel", () => {
  it("nombra la quincena con mes y año", () => {
    expect(getQuincenaLabel("QUINCENA_1", 12, 2026)).toBe(
      "Quincena 1 (01 al 15 de Diciembre 2026)",
    );
    expect(getQuincenaLabel("QUINCENA_2", 2, 2027)).toBe(
      "Quincena 2 (16 al 30/31 de Febrero 2027)",
    );
  });
});

describe("filterLogsByQuincena", () => {
  const logs = [
    log("a", "c", "2026-12-15T00:00:00.000Z", "05:00", "13:00"),
    log("b", "c", "2026-12-16T00:00:00.000Z", "05:00", "13:00"),
    log("c", "c", "2026-12-31T00:00:00.000Z", "05:00", "13:00"),
    log("d", "c", "2026-11-10T00:00:00.000Z", "05:00", "13:00"),
    log("e", "c", "2025-12-10T00:00:00.000Z", "05:00", "13:00"),
  ];

  it("el día 15 es de la primera quincena y el 16 de la segunda", () => {
    expect(
      filterLogsByQuincena(logs, "QUINCENA_1", 12, 2026).map((l) => l.id),
    ).toEqual(["a"]);
    expect(
      filterLogsByQuincena(logs, "QUINCENA_2", 12, 2026).map((l) => l.id),
    ).toEqual(["b", "c"]);
  });

  it("descarta otros meses y años", () => {
    expect(
      filterLogsByQuincena(logs, "QUINCENA_1", 11, 2026).map((l) => l.id),
    ).toEqual(["d"]);
    expect(
      filterLogsByQuincena(logs, "QUINCENA_1", 12, 2025).map((l) => l.id),
    ).toEqual(["e"]);
  });
});

describe("computePayrollRows", () => {
  const [coachRow, asesorRow] = computePayrollRows([coach, asesor], coachLogs, 2026);
  const RATE = 8337.6429;

  it("paga encima del salario solo recargos, extras y el día extra", () => {
    const expectedNight = Math.round(2 * RATE * 0.35 + 1 * RATE * 0.35); // 19-21 y 05-06
    const expectedHoliday = Math.round(12 * RATE * 0.9); // dos domingos de 6h
    const expectedOvertime = Math.round(2 * RATE * 1.25);
    const expectedExtraDay = Math.round(6 * RATE);
    expect(coachRow.settlement.nightSurcharge).toBe(expectedNight);
    expect(coachRow.settlement.holidaySurcharge).toBe(expectedHoliday);
    expect(coachRow.settlement.overtimePay).toBe(expectedOvertime);
    expect(coachRow.settlement.extraDayPay).toBe(expectedExtraDay);
    expect(coachRow.suplementario).toBe(expectedNight + expectedHoliday + expectedOvertime + expectedExtraDay);
    expect(coachRow).toMatchObject({ basicQuincenal: 875_453, turnosCount: 4, daysForTransport: 15, auxTransporte: 124_548, movilidad: 119_278 });
  });

  it("la fila coincide con la liquidación única (misma fuente que el desprendible)", () => {
    const s = settlePeriod({ baseSalary: coach.baseSalary, year: 2026, periodKind: "QUINCENA", shifts: coachLogs });
    expect(coachRow.netoPagar).toBe(s.netPay);
    expect(coachRow.totalDevengado).toBe(s.totalEarnings);
    expect(coachRow.totalDeducciones).toBe(s.totalDeductions);
  });

  it("excluye el auxilio de transporte por encima de 2 SMMLV", () => {
    expect(asesorRow).toMatchObject({
      basicQuincenal: 1_900_000,
      turnosCount: 0,
      suplementario: 0,
      auxTransporte: 0,
      movilidad: 119_278,
      totalDevengado: 1_900_000 + 119_278,
      totalDeducciones: 152_000,
      netoPagar: 1_900_000 + 119_278 - 152_000,
    });
  });

  it("totaliza la empresa sumando las filas", () => {
    const t = computePayrollTotals([coachRow, asesorRow]);
    expect(t.totalNeto).toBe(coachRow.netoPagar + asesorRow.netoPagar);
    expect(t.totalSuplementario).toBe(coachRow.suplementario);
    expect(t.totalMovilidad).toBe(2 * 119_278);
    expect(t.totalTransporte).toBe(124_548);
  });
});
