import { getLegalParameters } from "@/lib/legal-parameters";

// Ajustes de salario base (sin Prisma): floor = llevar al mínimo del año; annual = incremento anual.

export type SalaryAdjustmentMode = "floor" | "annual";

export interface SalaryRecord {
  id: string;
  baseSalary: number;
}

export interface SalaryChange {
  id: string;
  from: number;
  to: number;
}

// Variación del salario mínimo respecto al año anterior (2027: 1.927.746 / 1.750.905).
export function annualRaiseFactor(year: number): number {
  return getLegalParameters(year).smmlv / getLegalParameters(year - 1).smmlv;
}

export function computeSalaryAdjustments(
  employees: SalaryRecord[],
  { mode, year }: { mode: SalaryAdjustmentMode; year: number },
): SalaryChange[] {
  const minimum = getLegalParameters(year).smmlv;
  const factor = mode === "annual" ? annualRaiseFactor(year) : 1;
  return employees
    .map((e) => ({
      id: e.id,
      from: e.baseSalary,
      to: Math.max(minimum, Math.round(e.baseSalary * factor)),
    }))
    .filter((c) => c.to !== c.from);
}

export const ANNUAL_RAISE_AUDIT_ACTION = "ANNUAL_SALARY_RAISE";

// El incremento anual solo desde el 1 de enero (hora Colombia) y una sola vez por año.
export function annualRaiseBlockReason(
  year: number,
  currentYear: number,
  alreadyApplied: boolean,
): string | null {
  if (currentYear < year) return `El incremento ${year} solo puede aplicarse desde el 1 de enero de ${year}.`;
  if (alreadyApplied) return `El incremento ${year} ya fue aplicado: repetirlo subiría los salarios dos veces.`;
  return null;
}
