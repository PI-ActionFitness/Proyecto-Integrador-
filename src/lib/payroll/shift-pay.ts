import {
  calculateHourlyRate,
  calculateShiftWithTimes,
  overtimePayFromMinutes,
} from "@/lib/calculations";
import { isNextDayHolidayOrSunday, PAYROLL_CONSTANTS } from "@/lib/constants";
import { getSundayHolidayMultiplier } from "@/lib/legal-parameters";

// Turno tal como lo necesita la liquidación (sirve el WorkLog de Prisma o el JSON de la API).
export interface PayrollShift {
  date: string | Date;
  shiftType: string;
  startTime1?: string | null;
  endTime1?: string | null;
  startTime2?: string | null;
  endTime2?: string | null;
  isHoliday: boolean;
  // Día fuera de la programación: sus horas ordinarias no las cubre el salario fijo.
  isExtraDay?: boolean | null;
}

// Valores sin redondear; el redondeo se hace una vez por concepto en el periodo.
export interface ShiftPay {
  hoursWorked: number;
  regularHours: number;
  nightHours: number;
  holidayHours: number;
  overtimeHours: number;
  extraDayHours: number;
  coveredBySalary: number;
  nightSurcharge: number;
  holidaySurcharge: number;
  overtimePay: number;
  extraDayPay: number;
  supplementary: number;
}

const ZERO: ShiftPay = {
  hoursWorked: 0,
  regularHours: 0,
  nightHours: 0,
  holidayHours: 0,
  overtimeHours: 0,
  extraDayHours: 0,
  coveredBySalary: 0,
  nightSurcharge: 0,
  holidaySurcharge: 0,
  overtimePay: 0,
  extraDayPay: 0,
  supplementary: 0,
};

// Lo que un turno paga encima del salario fijo: recargos, horas extra y, si es día extra, sus horas ordinarias.
export function computeShiftPay(baseSalary: number, shift: PayrollShift): ShiftPay {
  if (shift.shiftType === "DESCANSO" || !shift.startTime1 || !shift.endTime1 || baseSalary <= 0) {
    return { ...ZERO };
  }

  const calc = calculateShiftWithTimes(
    baseSalary,
    shift.startTime1,
    shift.endTime1,
    shift.startTime2,
    shift.endTime2,
    shift.isHoliday,
    isNextDayHolidayOrSunday(shift.date),
    shift.date,
  );
  const m = calc.minutes;
  const rate = calculateHourlyRate(baseSalary) / 60; // por minuto
  const holidayMultiplier = getSundayHolidayMultiplier(shift.date);

  const regularMin = m.regularDay + m.regularNight + m.regularDayHoliday + m.regularNightHoliday;
  const nightMin = m.regularNight + m.regularNightHoliday;
  const holidayMin = m.regularDayHoliday + m.regularNightHoliday;
  const isExtraDay = Boolean(shift.isExtraDay);

  const nightSurcharge = nightMin * rate * PAYROLL_CONSTANTS.NIGHT_SURCHARGE_RATE;
  const holidaySurcharge = holidayMin * rate * (holidayMultiplier - PAYROLL_CONSTANTS.REGULAR_MULTIPLIER);
  const overtimePay = overtimePayFromMinutes(rate * 60, m, holidayMultiplier);
  const ordinary = regularMin * rate * PAYROLL_CONSTANTS.REGULAR_MULTIPLIER;
  const extraDayPay = isExtraDay ? ordinary : 0;

  return {
    hoursWorked: calc.hoursWorked,
    regularHours: regularMin / 60,
    nightHours: nightMin / 60,
    holidayHours: holidayMin / 60,
    overtimeHours: calc.overtimeHours,
    extraDayHours: isExtraDay ? regularMin / 60 : 0,
    coveredBySalary: isExtraDay ? 0 : ordinary,
    nightSurcharge,
    holidaySurcharge,
    overtimePay,
    extraDayPay,
    supplementary: nightSurcharge + holidaySurcharge + overtimePay + extraDayPay,
  };
}

export interface PeriodSupplements {
  shiftsCount: number;
  hoursWorked: number;
  nightHours: number;
  holidayHours: number;
  overtimeHours: number;
  extraDayHours: number;
  nightSurcharge: number;
  holidaySurcharge: number;
  overtimePay: number;
  extraDayPay: number;
  supplementary: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// Suma exacta por concepto y redondeo final a pesos; `supplementary` es la suma de lo redondeado.
export function computePeriodSupplements(baseSalary: number, shifts: PayrollShift[]): PeriodSupplements {
  const acc = shifts.reduce(
    (a, s) => {
      const p = computeShiftPay(baseSalary, s);
      return {
        shiftsCount: a.shiftsCount + (s.shiftType === "DESCANSO" ? 0 : 1),
        hoursWorked: a.hoursWorked + p.hoursWorked,
        nightHours: a.nightHours + p.nightHours,
        holidayHours: a.holidayHours + p.holidayHours,
        overtimeHours: a.overtimeHours + p.overtimeHours,
        extraDayHours: a.extraDayHours + p.extraDayHours,
        nightSurcharge: a.nightSurcharge + p.nightSurcharge,
        holidaySurcharge: a.holidaySurcharge + p.holidaySurcharge,
        overtimePay: a.overtimePay + p.overtimePay,
        extraDayPay: a.extraDayPay + p.extraDayPay,
      };
    },
    {
      shiftsCount: 0,
      hoursWorked: 0,
      nightHours: 0,
      holidayHours: 0,
      overtimeHours: 0,
      extraDayHours: 0,
      nightSurcharge: 0,
      holidaySurcharge: 0,
      overtimePay: 0,
      extraDayPay: 0,
    },
  );
  const nightSurcharge = Math.round(acc.nightSurcharge);
  const holidaySurcharge = Math.round(acc.holidaySurcharge);
  const overtimePay = Math.round(acc.overtimePay);
  const extraDayPay = Math.round(acc.extraDayPay);
  return {
    shiftsCount: acc.shiftsCount,
    hoursWorked: round2(acc.hoursWorked),
    nightHours: round2(acc.nightHours),
    holidayHours: round2(acc.holidayHours),
    overtimeHours: round2(acc.overtimeHours),
    extraDayHours: round2(acc.extraDayHours),
    nightSurcharge,
    holidaySurcharge,
    overtimePay,
    extraDayPay,
    supplementary: nightSurcharge + holidaySurcharge + overtimePay + extraDayPay,
  };
}
