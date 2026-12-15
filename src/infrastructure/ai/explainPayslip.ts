import { prisma } from "@/lib/prisma";
import { calculateShiftWithTimes } from "@/lib/calculations";
import {
  AUXILIO_TRANSPORTE_MENSUAL,
  AUXILIO_TRANSPORTE_QUINCENAL,
  LIMITE_AUXILIO_TRANSPORTE,
  isNextDayHolidayOrSunday,
} from "@/lib/constants";
import { getAIProvider } from "./client";
import {
  PayrollPeriodCode,
  PayslipBreakdown,
  PayslipExplanationResult,
} from "./types";

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const EXPLAIN_PAYSLIP_SYSTEM_PROMPT = `Eres un asistente amable de nómina colombiana en Nomiflex.
Tu tarea es explicarle a un colaborador su desprendible de pago en UN SOLO PÁRRAFO claro, cercano y fácil de entender en español.
Reglas:
- Explica con cifras exactas en pesos colombianos (COP) cuánto corresponde a Salario Básico, Recargos/Horas Extras (si aplica), Auxilio de Transporte (si aplica), qué es el IBC (Ingreso Base de Cotización, aclarando que el Auxilio de Transporte no entra en el IBC), y las deducciones legales de Salud (4%) y Pensión (4%).
- Cierra confirmando el Total Neto a Pagar.
- No uses jerga contable compleja ni listas largas; entrega un párrafo natural y transparente.`;

function formatCOP(amount: number): string {
  return `$${Math.round(amount).toLocaleString("es-CO")} COP`;
}

/**
 * Generador determinista en español claro para modo mock y pruebas unitarias.
 */
export function buildDeterministicPayslipExplanation(
  breakdown: PayslipBreakdown
): string {
  const firstName = breakdown.employeeName.split(" ")[0] || breakdown.employeeName;

  const surchargesText =
    breakdown.surchargesTotal > 0
      ? ` más ${formatCOP(breakdown.surchargesTotal)} por concepto de recargos y trabajo suplementario en ${breakdown.shiftsCount} turno(s) (${breakdown.totalHours}h)`
      : ` sin recargos adicionales registrados en este período`;

  const transportText =
    breakdown.transportAllowance > 0
      ? ` Además, recibes ${formatCOP(breakdown.transportAllowance)} de Auxilio de Transporte, el cual se suma completo a tu pago y no se tiene en cuenta para descuentos de seguridad social.`
      : ` En este período no aplica Auxilio de Transporte según el tope legal de 2 SMMLV.`;

  return (
    `Hola ${firstName}, en tu desprendible de ${breakdown.periodLabel} tu pago parte de un Salario Básico de ${formatCOP(breakdown.basicSalary)}${surchargesText}. ` +
    `Sobre tu IBC (Ingreso Base de Cotización) de ${formatCOP(breakdown.ibc)} —que suma tu básico y recargos salariales— se aplican los aportes obligatorios de ley: 4% de Salud EPS (${formatCOP(breakdown.healthDeduction)}) y 4% de Pensión AFP (${formatCOP(breakdown.pensionDeduction)}), para un total de deducciones de ${formatCOP(breakdown.totalDeductions)}.` +
    `${transportText} ` +
    `Al sumar tus ingresos y restar las deducciones de ley, tu total neto a recibir es de ${formatCOP(breakdown.netPay)}.`
  );
}

/**
 * Calcula el desglose determinista del desprendible del colaborador y genera
 * una explicación en lenguaje natural con el proveedor de IA activo (mock/gemini/openai).
 */
export async function explainPayslip(
  employeeId: string,
  year: number,
  month: number,
  period: PayrollPeriodCode = "Q1"
): Promise<PayslipExplanationResult> {
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
  });

  if (!employee) {
    throw new Error("Colaborador no encontrado.");
  }

  const isQ1 = period === "Q1";
  const isQ2 = period === "Q2";
  const startDay = isQ2 ? 16 : 1;
  const endDay = isQ1 ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

  const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

  const workLogs = await prisma.workLog.findMany({
    where: {
      employeeId: employee.id,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: { date: "asc" },
  });

  const basicSalary =
    period === "ALL" ? Math.round(employee.baseSalary) : Math.round(employee.baseSalary / 2);

  let overtimeAmount = 0;
  let nightSurchargeAmount = 0;
  let holidayAmount = 0;
  let totalHours = 0;
  let shiftsCount = 0;

  for (const log of workLogs) {
    if (log.shiftType === "DESCANSO") continue;
    shiftsCount += 1;
    totalHours += log.hoursWorked;

    const isoDate = new Date(log.date).toISOString().split("T")[0];
    const nextDayHoliday = isNextDayHolidayOrSunday(isoDate);
    const calc = calculateShiftWithTimes(
      employee.baseSalary,
      log.startTime1,
      log.endTime1,
      log.startTime2,
      log.endTime2,
      log.isHoliday,
      nextDayHoliday
    );

    overtimeAmount += calc.overtimePayment;
    if (log.isHoliday) {
      // Recargo dominical/festivo sobre el valor base de la hora
      const baseRegular = calc.regularHours * calc.hourlyRate;
      holidayAmount += Math.max(0, calc.regularPayment - baseRegular);
    } else {
      // Recargo nocturno ordinario (35% sobre hora base)
      const nightExtra = calc.regularNightHours * calc.hourlyRate * 0.35;
      nightSurchargeAmount += nightExtra;
    }
  }

  overtimeAmount = Math.round(overtimeAmount);
  nightSurchargeAmount = Math.round(nightSurchargeAmount);
  holidayAmount = Math.round(holidayAmount);

  const surchargesTotal = overtimeAmount + nightSurchargeAmount + holidayAmount;

  const eligibleForTransport = employee.baseSalary <= LIMITE_AUXILIO_TRANSPORTE;
  const transportAllowance = eligibleForTransport
    ? period === "ALL"
      ? AUXILIO_TRANSPORTE_MENSUAL
      : AUXILIO_TRANSPORTE_QUINCENAL
    : 0;

  // IBC incluye salario básico y recargos salariales; excluye auxilio de transporte
  const ibc = basicSalary + surchargesTotal;
  const healthDeduction = Math.round(ibc * 0.04);
  const pensionDeduction = Math.round(ibc * 0.04);
  const otherDeductions = 0;
  const totalDeductions = healthDeduction + pensionDeduction + otherDeductions;
  const netPay = basicSalary + surchargesTotal + transportAllowance - totalDeductions;

  const monthName = MONTH_NAMES[month - 1] || `Mes ${month}`;
  const periodLabel =
    period === "Q1"
      ? `Quincena 1 (1-15 ${monthName} ${year})`
      : period === "Q2"
      ? `Quincena 2 (16-${endDay} ${monthName} ${year})`
      : `${monthName} ${year} (Mes Completo)`;

  const breakdown: PayslipBreakdown = {
    employeeId: employee.id,
    employeeName: employee.name,
    role: employee.role,
    periodLabel,
    basicSalary,
    ibc,
    transportAllowance,
    surchargesTotal,
    overtimeAmount,
    nightSurchargeAmount,
    holidayAmount,
    healthDeduction,
    pensionDeduction,
    otherDeductions,
    totalDeductions,
    netPay,
    shiftsCount,
    totalHours: Number(totalHours.toFixed(2)),
  };

  const aiClient = getAIProvider();
  const explanation = await aiClient.generateText({
    systemPrompt: EXPLAIN_PAYSLIP_SYSTEM_PROMPT,
    userPrompt: `Explica el siguiente desprendible de pago en lenguaje claro:\n${JSON.stringify(
      {
        colaborador: breakdown.employeeName,
        periodo: breakdown.periodLabel,
        basico: breakdown.basicSalary,
        recargosTotales: breakdown.surchargesTotal,
        horasExtras: breakdown.overtimeAmount,
        recargoNocturno: breakdown.nightSurchargeAmount,
        recargoFestivo: breakdown.holidayAmount,
        auxilioTransporte: breakdown.transportAllowance,
        ibc: breakdown.ibc,
        salud4Porciento: breakdown.healthDeduction,
        pension4Porciento: breakdown.pensionDeduction,
        totalDeducciones: breakdown.totalDeductions,
        netoAPagar: breakdown.netPay,
      },
      null,
      2
    )}`,
    mockResponse: () => buildDeterministicPayslipExplanation(breakdown),
  });

  return {
    explanation,
    periodLabel,
    provider: aiClient.name,
    breakdown,
  };
}
