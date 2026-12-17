import { colombiaYearMonth } from "./colombia-time";

// Parámetros legales de nómina por año (Colombia). Única fuente de SMMLV, auxilio y recargo dominical.
// Las liquidaciones usan los valores del año del periodo, así los periodos pasados no cambian.

export interface LegalYearParameters {
  year: number;
  smmlv: number;
  transportAllowance: number;
  // Tope para el auxilio de transporte: hasta 2 SMMLV.
  transportThreshold: number;
  // Tarifa diaria del auxilio sobre 30 días, a dos decimales.
  dailyTransportAllowance: number;
  // false cuando se piden valores de un año sin parámetros cargados.
  isOfficial: boolean;
}

interface YearValues {
  smmlv: number;
  transportAllowance: number;
  source: string;
}

const VALUES_BY_YEAR: Record<number, YearValues> = {
  2026: {
    smmlv: 1_750_905,
    transportAllowance: 249_095,
    source: "Decreto de salario mínimo y auxilio de transporte 2026",
  },
  2027: {
    smmlv: 1_927_746,
    transportAllowance: 294_254,
    source:
      "Acuerdo tripartito del 15-12-2026 (+10,1 % SMMLV, +18,13 % auxilio); vigente desde el 01-01-2027",
  },
};

export const LEGAL_YEARS = Object.keys(VALUES_BY_YEAR)
  .map(Number)
  .sort((a, b) => a - b);

// Año por defecto de las funciones que aún no reciben el año: conserva el comportamiento previo.
export const DEFAULT_LEGAL_YEAR = 2026;

export function getLegalParameters(
  year: number = DEFAULT_LEGAL_YEAR,
): LegalYearParameters {
  const known = VALUES_BY_YEAR[year];
  const fallbackYear =
    year > LEGAL_YEARS[LEGAL_YEARS.length - 1]
      ? LEGAL_YEARS[LEGAL_YEARS.length - 1]
      : LEGAL_YEARS[0];
  const values = known ?? VALUES_BY_YEAR[fallbackYear];
  return {
    year,
    smmlv: values.smmlv,
    transportAllowance: values.transportAllowance,
    transportThreshold: 2 * values.smmlv,
    dailyTransportAllowance:
      Math.round((values.transportAllowance / 30) * 100) / 100,
    isOfficial: Boolean(known),
  };
}

// Año calendario de una fecha de turno o periodo ("YYYY-MM-DD", ISO o Date), en UTC como el resto del cálculo.
export function legalYearOf(date: string | Date): number {
  if (typeof date === "string") return Number(date.slice(0, 4));
  return date.getUTCFullYear();
}

function toIsoDay(date: string | Date): string {
  return typeof date === "string"
    ? date.slice(0, 10)
    : date.toISOString().slice(0, 10);
}

// Ley 2466 de 2025 (art. 14, CST art. 179): recargo dominical/festivo del 90 % desde el
// 01-07-2026 y del 100 % desde el 01-07-2027. Antes de 2026-07 se conserva 1.90x por
// reproducibilidad de lo ya liquidado (ver docs/baseline, E2.0).
export const FULL_SUNDAY_SURCHARGE_FROM = "2027-07-01";

export function getSundayHolidayMultiplier(
  date?: string | Date | null,
): number {
  if (!date) return 1.9;
  return toIsoDay(date) >= FULL_SUNDAY_SURCHARGE_FROM ? 2.0 : 1.9;
}

// Multiplicador del mes de un periodo (los cambios legales entran el día 1).
export function getPeriodSundayHolidayMultiplier(
  year: number,
  month: number,
): number {
  return getSundayHolidayMultiplier(
    `${year}-${String(month).padStart(2, "0")}-01`,
  );
}

export function formatMultiplier(multiplier: number): string {
  return `${multiplier.toFixed(2)}x`;
}

// Año en curso para valores por defecto (p. ej. salario de un colaborador nuevo).
export function currentLegalYear(now: Date = new Date()): number {
  return colombiaYearMonth(now).year;
}
