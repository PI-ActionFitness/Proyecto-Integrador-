import { describe, expect, it } from "vitest";
import {
  computePayrollRows,
  computePayrollTotals,
  filterLogsByQuincena,
  getQuincenaLabel,
  type QuincenaEmployee,
  type QuincenaWorkLog,
} from "../quincenal-calculations";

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
  hoursWorked: number,
  totalPayment: number,
): QuincenaWorkLog {
  return {
    id,
    employeeId,
    date,
    shiftType: "AM",
    startTime1: "05:00",
    endTime1: "13:00",
    authorizedBy: "Gerencia",
    hoursWorked,
    isHoliday: false,
    totalPayment,
  };
}

const coachLogs = [
  log("1", "c", "2026-12-01T00:00:00.000Z", 8, 66_701),
  log("2", "c", "2026-12-02T00:00:00.000Z", 8, 72_537),
  log("3", "c", "2026-12-03T00:00:00.000Z", 7.42, 63_725),
  log("4", "c", "2026-12-08T00:00:00.000Z", 8, 126_732),
  log("5", "c", "2026-12-10T00:00:00.000Z", 9, 86_293),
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
    log("a", "c", "2026-12-15T00:00:00.000Z", 1, 1),
    log("b", "c", "2026-12-16T00:00:00.000Z", 1, 1),
    log("c", "c", "2026-12-31T00:00:00.000Z", 1, 1),
    log("d", "c", "2026-11-10T00:00:00.000Z", 1, 1),
    log("e", "c", "2025-12-10T00:00:00.000Z", 1, 1),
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
  const [coachRow, asesorRow] = computePayrollRows([coach, asesor], coachLogs);

  it("liquida al coach con auxilio de transporte de 15 días", () => {
    expect(coachRow).toMatchObject({
      basicQuincenal: 875_453,
      turnosCount: 5,
      horasTurnos: 40.42,
      pagoTurnos: 415_988,
      daysForTransport: 15,
      auxTransporte: 124_548,
      totalDevengado: 1_415_989,
      deduccionSalud: 51_658,
      deduccionPension: 51_658,
      totalDeducciones: 103_316,
      netoPagar: 1_312_673,
    });
  });

  it("excluye el auxilio por encima de 2 SMMLV", () => {
    expect(asesorRow).toMatchObject({
      basicQuincenal: 1_900_000,
      turnosCount: 0,
      pagoTurnos: 0,
      auxTransporte: 0,
      totalDevengado: 1_900_000,
      totalDeducciones: 152_000,
      netoPagar: 1_748_000,
    });
  });

  it("totaliza la empresa", () => {
    expect(computePayrollTotals([coachRow, asesorRow])).toEqual({
      totalNeto: 3_060_673,
      totalDevengado: 3_315_989,
      totalDeducciones: 255_316,
      totalTurnosPago: 415_988,
      totalHoras: 40.42,
      totalSalud: 127_658,
      totalPension: 127_658,
      totalTransporte: 124_548,
    });
  });
});
