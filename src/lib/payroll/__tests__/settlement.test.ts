import { describe, it, expect } from "vitest";
import { calculateShiftWithTimes, calculateTransportAllowance } from "@/lib/calculations";
import { getLegalParameters } from "@/lib/legal-parameters";
import { computeShiftPay, computePeriodSupplements, settlePeriod, type PayrollShift } from "@/lib/payroll";

const S = 1_750_905; // SMMLV 2026
const RATE = 8337.6429;

const shift = (over: Partial<PayrollShift>): PayrollShift => ({
  date: "2026-12-07", // lunes
  shiftType: "AM",
  startTime1: "05:00",
  endTime1: "13:00",
  isHoliday: false,
  isExtraDay: false,
  ...over,
});

describe("computeShiftPay — lo que se paga encima del salario fijo", () => {
  it("turno PM entre semana: solo el recargo nocturno de 2h (35%)", () => {
    const p = computeShiftPay(S, shift({ shiftType: "PM", startTime1: "13:00", endTime1: "21:00" }));
    expect(p.nightSurcharge).toBeCloseTo(2 * RATE * 0.35, 4);
    expect(p.holidaySurcharge).toBe(0);
    expect(p.overtimePay).toBe(0);
    expect(p.extraDayPay).toBe(0);
    expect(p.supplementary).toBeCloseTo(2 * RATE * 0.35, 4);
  });

  it("domingo dentro de la jornada: solo el recargo dominical (0.90)", () => {
    const p = computeShiftPay(S, shift({ date: "2026-12-06", startTime1: "07:00", endTime1: "13:00", isHoliday: true }));
    expect(p.holidaySurcharge).toBeCloseTo(6 * RATE * 0.9, 4);
    expect(p.extraDayPay).toBe(0);
  });

  it("domingo como día extra: recargo + horas ordinarias = 1.90x completo", () => {
    const p = computeShiftPay(
      S,
      shift({ date: "2026-12-06", startTime1: "07:00", endTime1: "13:00", isHoliday: true, isExtraDay: true }),
    );
    expect(p.extraDayPay).toBeCloseTo(6 * RATE, 4);
    expect(Math.round(p.supplementary)).toBe(Math.round(6 * RATE * 1.9));
  });

  it("horas extra desde la 8.ª hora del turno: 2h diurnas a 1.25x", () => {
    const p = computeShiftPay(S, shift({ startTime1: "05:00", endTime1: "15:00" }));
    expect(p.overtimeHours).toBe(2);
    expect(p.overtimePay).toBeCloseTo(2 * RATE * 1.25, 4);
    expect(p.nightSurcharge).toBeCloseTo(1 * RATE * 0.35, 4); // 05:00-06:00
  });

  it("salario cubierto + suplementario = valor bruto del turno", () => {
    const cases = [
      shift({ shiftType: "PM", startTime1: "13:00", endTime1: "23:00" }),
      shift({ date: "2026-12-06", startTime1: "07:00", endTime1: "17:00", isHoliday: true }),
      shift({ date: "2026-12-05", startTime1: "18:00", endTime1: "04:00" }),
    ];
    for (const c of cases) {
      const p = computeShiftPay(S, c);
      const gross = calculateShiftWithTimes(S, c.startTime1!, c.endTime1!, null, null, c.isHoliday, c.date === "2026-12-05", c.date);
      expect(Math.abs(p.coveredBySalary + p.supplementary - gross.totalPayment)).toBeLessThanOrEqual(1);
    }
  });

  it("DESCANSO no genera pago", () => {
    const p = computeShiftPay(S, shift({ shiftType: "DESCANSO", startTime1: "00:00", endTime1: "00:00" }));
    expect(p.supplementary).toBe(0);
    expect(p.hoursWorked).toBe(0);
  });
});

describe("settlePeriod — una sola liquidación", () => {
  const logs = [
    shift({ shiftType: "PM", startTime1: "13:00", endTime1: "21:00" }),
    shift({ date: "2026-12-06", startTime1: "07:00", endTime1: "13:00", isHoliday: true }),
    shift({ date: "2026-12-08", startTime1: "05:00", endTime1: "15:00" }),
  ];

  it("quincena por defecto: básico, suplementarios, transporte, movilidad, IBC y neto", () => {
    const sup = computePeriodSupplements(S, logs);
    const r = settlePeriod({ baseSalary: S, year: 2026, periodKind: "QUINCENA", shifts: logs });

    expect(r.basic).toBe(Math.round(S / 2));
    expect(r.nightSurcharge).toBe(sup.nightSurcharge);
    expect(r.holidaySurcharge).toBe(sup.holidaySurcharge);
    expect(r.overtimePay).toBe(sup.overtimePay);
    expect(r.transportDays).toBe(15);
    expect(r.transport).toBe(calculateTransportAllowance(S, 15, 2026).proportionalAllowance);
    expect(r.mobility).toBe(119_278);

    const salarial = r.basic + r.nightSurcharge + r.holidaySurcharge + r.overtimePay + r.extraDayPay;
    expect(r.ibc).toBe(salarial);
    expect(r.health).toBe(Math.round(salarial * 0.04));
    expect(r.pension).toBe(Math.round(salarial * 0.04));
    expect(r.totalEarnings).toBe(salarial + r.transport + r.mobility);
    expect(r.netPay).toBe(r.totalEarnings - r.health - r.pension);
  });

  it("el IBC nunca baja del mínimo proporcional a los días", () => {
    const r = settlePeriod({
      baseSalary: S,
      year: 2026,
      periodKind: "QUINCENA",
      shifts: [],
      overrides: { basic: 100_000 },
    });
    expect(r.ibc).toBe(Math.round((getLegalParameters(2026).smmlv / 30) * 15));
  });

  it("los ajustes manuales del desprendible cambian el resultado de forma explícita", () => {
    const base = settlePeriod({ baseSalary: S, year: 2026, periodKind: "QUINCENA", shifts: logs });
    const adj = settlePeriod({
      baseSalary: S,
      year: 2026,
      periodKind: "QUINCENA",
      shifts: logs,
      overrides: { otherDeductions: 50_000, disability: 20_000 },
    });
    // La incapacidad es salarial (suma al IBC); las otras deducciones solo restan del neto.
    expect(adj.totalEarnings).toBe(base.totalEarnings + 20_000);
    expect(adj.ibc).toBe(base.ibc + 20_000);
    expect(adj.netPay).toBe(adj.totalEarnings - adj.health - adj.pension - 50_000);
  });

  it("mes completo usa salario completo, 30 días y movilidad mensual", () => {
    const r = settlePeriod({ baseSalary: S, year: 2026, periodKind: "MES", shifts: [] });
    expect(r.basic).toBe(S);
    expect(r.transportDays).toBe(30);
    expect(r.mobility).toBe(238_556);
  });
});
