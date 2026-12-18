import { createHash } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { settlePeriod } from "@/lib/payroll";
import { getAIProvider } from "./client";
import {
  AnonymizedPayslipRatios,
  PayrollPeriodCode,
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
Recibirás únicamente proporciones y porcentajes anonimizados de un desprendible de pago (sin nombre, cédula ni salario absoluto).
Tu tarea es explicar al colaborador en UN SOLO PÁRRAFO claro, cercano y en español qué significan los conceptos de su desprendible:
- Cómo los recargos (nocturnos, extras, festivos) se suman sobre el salario básico.
- Qué es el IBC (Ingreso Base de Cotización) y por qué el Auxilio de Transporte no entra en el IBC.
- Por qué se descuentan los aportes obligatorios de ley (4% Salud EPS y 4% Pensión AFP sobre el IBC).
- Qué proporción final corresponde al pago neto.
Usa un tono transparente y fácil de entender, sin jerga contable compleja.`;

const CachedExplanationSchema = z.object({
  explanation: z.string().min(1),
});

function roundPercent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Number(((part / whole) * 100).toFixed(2));
}

function computeSha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/**
 * Generador determinista basado únicamente en proporciones y porcentajes anonimizados.
 */
export function buildDeterministicPayslipExplanation(
  ratios: AnonymizedPayslipRatios
): string {
  const surchargeParts: string[] = [];
  if (ratios.recargoNocturnoPorcentaje > 0) {
    surchargeParts.push(`recargo nocturno (${ratios.recargoNocturnoPorcentaje}% del básico)`);
  }
  if (ratios.horasExtrasPorcentaje > 0) {
    surchargeParts.push(`horas extras (${ratios.horasExtrasPorcentaje}% del básico)`);
  }
  if (ratios.recargoFestivoPorcentaje > 0) {
    surchargeParts.push(`recargo dominical/festivo (${ratios.recargoFestivoPorcentaje}% del básico)`);
  }
  if (ratios.diaExtraPorcentaje > 0) {
    surchargeParts.push(`horas ordinarias de días extra (${ratios.diaExtraPorcentaje}% del básico)`);
  }

  const surchargesText =
    surchargeParts.length > 0
      ? ` Además de tu salario básico, acumulaste trabajo suplementario en ${ratios.shiftsCount} turno(s) (${ratios.totalHours}h) correspondiente a ${surchargeParts.join(", ")}.`
      : ` En este período no se registraron recargos adicionales sobre tu salario básico.`;

  const transportText = ratios.aplicaAuxilioTransporte
    ? ` También recibes Auxilio de Transporte (equivalente al ${ratios.auxilioTransportePorcentaje}% de tu básico), el cual se paga completo y por ley queda excluido del IBC.`
    : ` En este período no aplica Auxilio de Transporte según el tope legal vigente de 2 SMMLV.`;

  return (
    `En tu desprendible de ${ratios.periodLabel}, tu pago parte del salario básico del período.${surchargesText}` +
    ` Tu IBC (Ingreso Base de Cotización) representa ${ratios.ibcRatio}x de tu básico porque suma únicamente los ingresos salariales.` +
    ` Sobre ese IBC se calculan los aportes obligatorios de ley: ${ratios.saludPorcentaje}% para Salud (EPS) y ${ratios.pensionPorcentaje}% para Pensión (AFP), sumando un ${ratios.totalDeduccionesPorcentaje}% de deducciones legales sobre el IBC.${transportText}` +
    ` Tras aplicar estos conceptos, tu pago neto final equivale al ${ratios.netoPorcentaje}% del total devengado en el período.`
  );
}

/**
 * Calcula proporciones anonimizadas del desprendible (sin salario absoluto ni PII),
 * verifica caché SHA-256 en AiAuditCache y genera la explicación en lenguaje simple.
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

  // Misma liquidación que la tabla y el desprendible (src/lib/payroll).
  const settlement = settlePeriod({
    baseSalary: employee.baseSalary,
    year,
    periodKind: period === "ALL" ? "MES" : "QUINCENA",
    shifts: workLogs,
  });
  const basicSalary = settlement.basic;
  const nightSurchargeAmount = settlement.nightSurcharge;
  const overtimeAmount = settlement.overtimePay;
  const holidayAmount = settlement.holidaySurcharge;
  const extraDayAmount = settlement.extraDayPay;
  const shiftsCount = settlement.supplements.shiftsCount;
  const totalHours = settlement.supplements.hoursWorked;
  const eligibleForTransport = settlement.isEntitledToTransport;
  const transportAllowance = settlement.transport;
  const ibc = settlement.ibc;
  const grossTotal = settlement.totalEarnings;
  const netPay = settlement.netPay;

  const monthName = MONTH_NAMES[month - 1] || `Mes ${month}`;
  const periodLabel =
    period === "Q1"
      ? `Quincena 1 (1-15 ${monthName} ${year})`
      : period === "Q2"
      ? `Quincena 2 (16-${endDay} ${monthName} ${year})`
      : `${monthName} ${year} (Mes Completo)`;

  // Payload estrictamente anonimizado: solo ratios y porcentajes (sin salario absoluto ni PII)
  const ratios: AnonymizedPayslipRatios = {
    periodLabel,
    shiftsCount,
    totalHours: Number(totalHours.toFixed(2)),
    ibcRatio: basicSalary > 0 ? Number((ibc / basicSalary).toFixed(3)) : 1,
    recargoNocturnoPorcentaje: roundPercent(nightSurchargeAmount, basicSalary),
    horasExtrasPorcentaje: roundPercent(overtimeAmount, basicSalary),
    recargoFestivoPorcentaje: roundPercent(holidayAmount, basicSalary),
    diaExtraPorcentaje: roundPercent(extraDayAmount, basicSalary),
    auxilioTransportePorcentaje: roundPercent(transportAllowance, basicSalary),
    saludPorcentaje: 4,
    pensionPorcentaje: 4,
    totalDeduccionesPorcentaje: 8,
    netoPorcentaje: roundPercent(netPay, grossTotal),
    aplicaAuxilioTransporte: eligibleForTransport,
  };

  const inputHash = computeSha256(ratios);
  const periodKey = `${year}-${String(month).padStart(2, "0")}-${period}`;
  const cacheKey = `payslip:${employee.id}:${periodKey}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // TTL 30 días
  const aiClient = getAIProvider();

  // 1. Verificar caché por hash SHA-256 ignorando entradas expiradas
  const cached = await prisma.aiAuditCache.findFirst({
    where: {
      cacheKey,
      expiresAt: { gt: now },
    },
  });

  if (cached && cached.inputHash === inputHash) {
    const parsedCached = CachedExplanationSchema.safeParse(cached.payload);
    if (parsedCached.success) {
      return {
        explanation: parsedCached.data.explanation,
        periodLabel,
        provider: aiClient.name,
        source: "cache",
        inputHash,
        ratios,
      };
    }
  }

  // 2. Invocar IA solo con porcentajes y proporciones (si da timeout/falla, no guarda caché)
  const explanation = await aiClient.generateText({
    systemPrompt: EXPLAIN_PAYSLIP_SYSTEM_PROMPT,
    userPrompt: `Explica este desprendible usando únicamente las proporciones y porcentajes recibidos:\n${JSON.stringify(ratios, null, 2)}`,
    mockResponse: () => buildDeterministicPayslipExplanation(ratios),
  });

  // 3. Persistir en caché por hash con TTL de 30 días
  await prisma.aiAuditCache.upsert({
    where: { cacheKey },
    update: {
      inputHash,
      payload: { explanation },
      expiresAt,
    },
    create: {
      cacheKey,
      kind: "EXPLAIN_PAYSLIP",
      inputHash,
      payload: { explanation },
      expiresAt,
    },
  });

  return {
    explanation,
    periodLabel,
    provider: aiClient.name,
    source: "ai",
    inputHash,
    ratios,
  };
}
