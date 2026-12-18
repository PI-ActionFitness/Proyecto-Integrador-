import { calculateTransportAllowance } from "@/lib/calculations";
import { getLegalParameters } from "@/lib/legal-parameters";
import { computePeriodSupplements, type PayrollShift, type PeriodSupplements } from "./shift-pay";

// Única liquidación del periodo (E2.2): la usan la tabla quincenal, el desprendible, el Excel y la IA.

export type PayrollPeriodKind = "QUINCENA" | "MES";

const PERIOD_DAYS: Record<PayrollPeriodKind, number> = { QUINCENA: 15, MES: 30 };

// Auxilio de movilidad (no salarial) que la empresa paga por periodo.
export const MOBILITY_ALLOWANCE: Record<PayrollPeriodKind, number> = { QUINCENA: 119_278, MES: 238_556 };

export const HEALTH_RATE = 0.04;
export const PENSION_RATE = 0.04;

export function defaultBasic(baseSalary: number, kind: PayrollPeriodKind): number {
  return kind === "MES" ? baseSalary : Math.round(baseSalary / 2);
}

export function defaultTransportDays(kind: PayrollPeriodKind): number {
  return PERIOD_DAYS[kind];
}

// Valores que la gerencia puede ajustar en el desprendible; lo que no llega toma el valor calculado.
export interface SettlementOverrides {
  basic?: number;
  transportDays?: number;
  nightSurcharge?: number;
  holidaySurcharge?: number;
  overtimePay?: number;
  extraDayPay?: number;
  mobility?: number;
  monta?: number;
  completarTurno?: number;
  disability?: number;
  otherDeductions?: number;
}

export interface SettlementInput {
  baseSalary: number;
  year: number;
  periodKind: PayrollPeriodKind;
  shifts: PayrollShift[];
  overrides?: SettlementOverrides;
}

export interface SettlementResult {
  supplements: PeriodSupplements;
  basic: number;
  nightSurcharge: number;
  holidaySurcharge: number;
  overtimePay: number;
  extraDayPay: number;
  transportDays: number;
  isEntitledToTransport: boolean;
  transport: number;
  mobility: number;
  monta: number;
  completarTurno: number;
  disability: number;
  totalEarnings: number;
  ibc: number;
  health: number;
  pension: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
}

const money = (n: number | undefined, fallback: number) => Math.round(n ?? fallback);

export function settlePeriod({ baseSalary, year, periodKind, shifts, overrides = {} }: SettlementInput): SettlementResult {
  const supplements = computePeriodSupplements(baseSalary, shifts);
  const periodDays = PERIOD_DAYS[periodKind];

  const basic = money(overrides.basic, defaultBasic(baseSalary, periodKind));
  const nightSurcharge = money(overrides.nightSurcharge, supplements.nightSurcharge);
  const holidaySurcharge = money(overrides.holidaySurcharge, supplements.holidaySurcharge);
  const overtimePay = money(overrides.overtimePay, supplements.overtimePay);
  const extraDayPay = money(overrides.extraDayPay, supplements.extraDayPay);

  const transportDays = Math.max(0, Math.round(overrides.transportDays ?? periodDays));
  const transportCalc = calculateTransportAllowance(baseSalary, transportDays, year);
  const transport = Math.round(transportCalc.proportionalAllowance);

  const mobility = money(overrides.mobility, MOBILITY_ALLOWANCE[periodKind]);
  const monta = money(overrides.monta, 0);
  const completarTurno = money(overrides.completarTurno, 0);
  const disability = money(overrides.disability, 0);
  const otherDeductions = money(overrides.otherDeductions, 0);

  const totalEarnings =
    basic + nightSurcharge + holidaySurcharge + overtimePay + extraDayPay +
    transport + mobility + monta + completarTurno + disability;

  // IBC: todo lo salarial; sin transporte, movilidad, monta ni completar turno. Mínimo: SMMLV proporcional.
  const salarial = basic + nightSurcharge + holidaySurcharge + overtimePay + extraDayPay + disability;
  const smmlv = getLegalParameters(year).smmlv;
  const ibcDays = Math.min(transportDays, periodDays);
  const minIbc = baseSalary >= smmlv && ibcDays > 0 ? Math.round((smmlv / 30) * ibcDays) : 0;
  const ibc = Math.max(salarial, minIbc);

  const health = Math.round(ibc * HEALTH_RATE);
  const pension = Math.round(ibc * PENSION_RATE);
  const totalDeductions = health + pension + otherDeductions;

  return {
    supplements,
    basic,
    nightSurcharge,
    holidaySurcharge,
    overtimePay,
    extraDayPay,
    transportDays,
    isEntitledToTransport: transportCalc.entitled,
    transport,
    mobility,
    monta,
    completarTurno,
    disability,
    totalEarnings,
    ibc,
    health,
    pension,
    otherDeductions,
    totalDeductions,
    netPay: Math.max(0, totalEarnings - totalDeductions),
  };
}
