import { computePeriodSupplements, computeShiftPay, defaultBasic, type PayrollPeriodKind } from "@/lib/payroll";
import type { EmployeeMetric } from "@/types/admin";

export interface DashboardFilters {
  periodKind: PayrollPeriodKind;
  locationId: string | null;
}

export interface LocationPoint {
  locationId: string | null;
  name: string;
  supplementary: number;
  hours: number;
  shifts: number;
}

export interface DayPoint {
  day: number;
  label: string;
  overtimeHours: number;
  nightHours: number;
  supplementary: number;
}

export interface DashboardSummary {
  basic: number;
  supplementary: number;
  estimatedPayroll: number;
  activeEmployees: number;
  employeesWithShifts: number;
  hoursWorked: number;
  overtimeHours: number;
  holidayHours: number;
  nightHours: number;
  byLocation: LocationPoint[];
  byDay: DayPoint[];
}

export const NO_LOCATION_LABEL = "Sin sede";

const round2 = (n: number) => Math.round(n * 100) / 100;
const roundPesos = (n: number) => Math.round(n);

// Único cálculo de KPIs del dashboard: todo sale del motor de nómina.
export function summarizeDashboard(rows: EmployeeMetric[], filters: DashboardFilters): DashboardSummary {
  let basic = 0;
  let supplementary = 0;
  let activeEmployees = 0;
  let employeesWithShifts = 0;
  let hoursWorked = 0;
  let overtimeHours = 0;
  let holidayHours = 0;
  let nightHours = 0;
  const locations = new Map<string | null, LocationPoint>();
  const days = new Map<number, DayPoint>();

  for (const { employee, workLogs } of rows) {
    const isActive = employee.isActive !== false;
    const inScope = filters.locationId === null || employee.locationId === filters.locationId;
    if (isActive && inScope) {
      basic += defaultBasic(employee.baseSalary, filters.periodKind);
      activeEmployees += 1;
    }

    // Solo cuentan turnos de la sede filtrada, aunque la API devuelva otros.
    const worked = workLogs.filter(
      (l) =>
        l.shiftType !== ("DESCANSO" as string) &&
        (filters.locationId === null || (l.locationId ?? l.location?.id ?? null) === filters.locationId)
    );
    if (worked.length === 0) continue;
    employeesWithShifts += 1;
    supplementary += computePeriodSupplements(employee.baseSalary, worked).supplementary;

    for (const l of worked) {
      const pay = computeShiftPay(employee.baseSalary, l);
      hoursWorked += pay.hoursWorked;
      overtimeHours += pay.overtimeHours;
      holidayHours += pay.holidayHours;
      nightHours += pay.nightHours;

      const locationId = l.locationId ?? l.location?.id ?? null;
      const point = locations.get(locationId) ?? {
        locationId,
        name: l.location?.name ?? NO_LOCATION_LABEL,
        supplementary: 0,
        hours: 0,
        shifts: 0,
      };
      point.supplementary += pay.supplementary;
      point.hours += pay.hoursWorked;
      point.shifts += 1;
      locations.set(locationId, point);

      const day = new Date(l.date).getUTCDate();
      const dayPoint = days.get(day) ?? {
        day,
        label: `Día ${String(day).padStart(2, "0")}`,
        overtimeHours: 0,
        nightHours: 0,
        supplementary: 0,
      };
      dayPoint.overtimeHours += pay.overtimeHours;
      dayPoint.nightHours += pay.nightHours;
      dayPoint.supplementary += pay.supplementary;
      days.set(day, dayPoint);
    }
  }

  return {
    basic,
    supplementary,
    estimatedPayroll: basic + supplementary,
    activeEmployees,
    employeesWithShifts,
    hoursWorked: round2(hoursWorked),
    overtimeHours: round2(overtimeHours),
    holidayHours: round2(holidayHours),
    nightHours: round2(nightHours),
    byLocation: [...locations.values()]
      .map((p) => ({ ...p, supplementary: roundPesos(p.supplementary), hours: round2(p.hours) }))
      .sort((a, b) => b.supplementary - a.supplementary),
    byDay: [...days.values()]
      .map((p) => ({
        ...p,
        overtimeHours: round2(p.overtimeHours),
        nightHours: round2(p.nightHours),
        supplementary: roundPesos(p.supplementary),
      }))
      .sort((a, b) => a.day - b.day),
  };
}
