import { describe, expect, it } from "vitest";
import {
  calculateHolidayPay,
  calculateHourlyRate,
  calculateShiftWithTimes,
  calculateTransportAllowance,
} from "../calculations";
import { getBaseSalaryByRole, isColombianHolidayOrSunday } from "../constants";
import { computePayrollRows } from "@/components/payroll/quincenal-calculations";
import { computePeriodSupplements } from "@/lib/payroll";
import {
  computeSettlement,
  computeTransport,
} from "@/components/payslip/payslip-calculations";

const SMMLV_2027 = 1_927_746;

describe("recargo dominical por fecha (Ley 2466)", () => {
  // 07:00–13:00 es todo diurno: pago = 6 h × valor hora × multiplicador.
  const shift = (date?: string) =>
    calculateShiftWithTimes(
      SMMLV_2027,
      "07:00",
      "13:00",
      null,
      null,
      true,
      false,
      date,
    );
  const rate = calculateHourlyRate(SMMLV_2027);

  it("1.90x hasta junio de 2027 y sin fecha", () => {
    expect(shift("2027-06-27").totalPayment).toBe(Math.round(6 * rate * 1.9));
    expect(shift().totalPayment).toBe(Math.round(6 * rate * 1.9));
  });

  it("2.00x desde el 1 de julio de 2027", () => {
    expect(shift("2027-07-04").totalPayment).toBe(Math.round(6 * rate * 2.0));
    expect(calculateHolidayPay(SMMLV_2027, 6, "2027-07-04")).toBe(
      Math.round(6 * rate * 2.0),
    );
  });

  it("las descripciones de festivo muestran el recargo vigente", () => {
    expect(isColombianHolidayOrSunday("2026-12-20").description).toContain(
      "1.90x",
    );
    expect(isColombianHolidayOrSunday("2027-07-04").description).toContain(
      "2.00x",
    );
  });
});

describe("auxilio de transporte 2027", () => {
  it("$294.254 mensual, 9.808,47 diarios y tope de 3.855.492", () => {
    expect(calculateTransportAllowance(SMMLV_2027, 15, 2027)).toMatchObject({
      entitled: true,
      monthlyAllowance: 294_254,
      dailyAllowance: 9808.47,
      proportionalAllowance: 147_127,
      salaryThreshold: 3_855_492,
    });
  });

  it("3.800.000 queda dentro del tope en 2027 pero no en 2026", () => {
    expect(calculateTransportAllowance(3_800_000, 15, 2027).entitled).toBe(
      true,
    );
    expect(calculateTransportAllowance(3_800_000, 15, 2026).entitled).toBe(
      false,
    );
    expect(calculateTransportAllowance(3_800_000, 15).entitled).toBe(false);
  });

  it("la tabla quincenal y el desprendible usan el año del periodo", () => {
    const emp = {
      id: "e",
      name: "E",
      documentNumber: "1",
      role: "COACH" as const,
      baseSalary: SMMLV_2027,
    };
    expect(computePayrollRows([emp], [], 2027)[0].auxTransporte).toBe(147_127);
    expect(computeTransport(SMMLV_2027, "15", 2027).transportAllowance).toBe(
      147_127,
    );
  });
});

describe("desprendible 2027", () => {
  it("el IBC mínimo usa el SMMLV del año", () => {
    const settlement = computeSettlement({
      baseSalary: SMMLV_2027,
      periodType: "QUINCENA_1",
      year: 2027,
      basicSalaryInput: "100000",
      nightHoursInput: "0",
      supplementaryPayInput: "0",
      holidayPayInput: "0",
      holidayHoursInput: "0",
      overtimePayInput: "0",
      extraDayPayInput: "0",
      transportDays: 15,
      mobilityAllowanceInput: "0",
      auxilioMonta: "0",
      completarTurnoValue: "0",
      disabilityPay: "0",
      otherDeductions: "0",
    });
    expect(settlement.ibcBase).toBe(963_873);
  });

  it("los dominicales de julio de 2027 se liquidan a 2.00x", () => {
    const log = {
      id: "1",
      date: "2027-07-04T00:00:00.000Z",
      shiftType: "AM",
      startTime1: "07:00",
      endTime1: "13:00",
      hoursWorked: 6,
      totalPayment: 0,
      isHoliday: true,
    };
    const rate = calculateHourlyRate(SMMLV_2027);
    // Dentro de la jornada: solo el recargo (100 %); como día extra: 2.00x completo.
    expect(computePeriodSupplements(SMMLV_2027, [log]).holidaySurcharge).toBe(Math.round(6 * rate * 1.0));
    const extra = computePeriodSupplements(SMMLV_2027, [{ ...log, isExtraDay: true }]);
    // Recargo y horas del día extra son líneas distintas, cada una redondeada a pesos: ±1.
    expect(Math.abs(extra.holidaySurcharge + extra.extraDayPay - Math.round(6 * rate * 2.0))).toBeLessThanOrEqual(1);
  });
});

describe("salario por defecto de colaboradores nuevos", () => {
  it("SMMLV del año y COACH_PRO nunca por debajo del mínimo", () => {
    expect(getBaseSalaryByRole("COACH", 2026)).toBe(1_750_905);
    expect(getBaseSalaryByRole("ASESOR", 2027)).toBe(SMMLV_2027);
    // Decisión 2026-12-18: COACH_PRO sube cada año con la variación del mínimo.
    expect(getBaseSalaryByRole("COACH_PRO", 2026)).toBe(2_200_000);
    expect(getBaseSalaryByRole("COACH_PRO", 2027)).toBe(Math.round(2_200_000 * (SMMLV_2027 / 1_750_905)));
    expect(getBaseSalaryByRole("", 2027)).toBe(SMMLV_2027);
  });
});
