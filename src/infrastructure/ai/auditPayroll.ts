import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { calculateDetailedShiftHours } from "@/lib/calculations";
import { isColombianHolidayOrSunday, isNextDayHolidayOrSunday } from "@/lib/constants";
import { getAIProvider } from "./client";
import {
  AnonymizedEmployeePeriodSummary,
  PayrollAuditAlert,
  PayrollAuditResponseSchema,
  PayrollAuditResult,
  PayrollPeriodCode,
} from "./types";

const AUDIT_SYSTEM_PROMPT = `Eres un auditor experto en nómina colombiana (Código Sustantivo del Trabajo) para Nomiflex.
Recibirás un JSON resumido y anonimizado por employeeId correspondiente a un período de nómina (quincena o mes).
Tu tarea es detectar anomalías operativas, riesgos legales o sobrecostos ANTES del cierre de nómina.
Devuelve EXCLUSIVAMENTE un JSON válido que cumpla el esquema solicitado con una lista de alertas (severity: LOW | MEDIUM | HIGH | CRITICAL, type, employeeId, description, suggestion).
Reglas clave:
- CRITICAL: 7 o más días consecutivos sin descanso obligatorio, o turnos partidos en fin de semana/festivo.
- HIGH: overtimeHours > 10 en el período o carga horaria muy alta.
- MEDIUM: nocturnalHours > 40 en el período o rotación inusual en 3 o más sedes.
- LOW: colaborador activo sin turnos registrados u observación informativa (employeeId: "GENERAL") si todo está en orden.
Responde siempre en español claro y conciso. Nunca inventes nombres ni cédulas; usa exclusivamente el employeeId recibido.`;

const AUDIT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    alerts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: {
            type: "string",
            enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
          },
          type: { type: "string" },
          employeeId: { type: "string" },
          description: { type: "string" },
          suggestion: { type: "string" },
        },
        required: ["severity", "type", "employeeId", "description", "suggestion"],
        additionalProperties: false,
      },
    },
  },
  required: ["alerts"],
  additionalProperties: false,
};

function computeMaxConsecutiveDays(isoDates: string[]): number {
  if (isoDates.length === 0) return 0;
  const uniqueDays = Array.from(new Set(isoDates)).sort();
  let maxStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(`${uniqueDays[i - 1]}T00:00:00Z`).getTime();
    const curr = new Date(`${uniqueDays[i]}T00:00:00Z`).getTime();
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      currentStreak += 1;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else {
      currentStreak = 1;
    }
  }

  return maxStreak;
}

export function computeSha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/**
 * Generador determinista de alertas basado en el JSON anonimizado (modo mock y pruebas).
 */
export function buildDeterministicAuditAlerts(
  summaries: AnonymizedEmployeePeriodSummary[],
  period: PayrollPeriodCode
): PayrollAuditAlert[] {
  const alerts: PayrollAuditAlert[] = [];
  const highHoursThreshold = period === "ALL" ? 192 : 96;

  for (const emp of summaries) {
    if (emp.maxConsecutiveWorkDays >= 7) {
      alerts.push({
        severity: "CRITICAL",
        type: "NO_REST_STREAK",
        employeeId: emp.employeeId,
        description: `Registra ${emp.maxConsecutiveWorkDays} días consecutivos laborados sin día de descanso obligatorio.`,
        suggestion:
          "Verifica si faltó registrar un día de DESCANSO o programa descanso compensatorio antes de cerrar la nómina.",
      });
    }

    if (emp.weekendPartidoCount > 0) {
      alerts.push({
        severity: "CRITICAL",
        type: "WEEKEND_SPLIT_SHIFT",
        employeeId: emp.employeeId,
        description: `Tiene ${emp.weekendPartidoCount} turno(s) tipo PARTIDO registrado(s) en fin de semana o festivo.`,
        suggestion:
          "Revisa la política operativa de turnos partidos y corrige el tipo de turno si corresponde a novedad.",
      });
    }

    if (emp.overtimeHours > 10) {
      alerts.push({
        severity: "HIGH",
        type: "OVERTIME_ANOMALY",
        employeeId: emp.employeeId,
        description: `Acumula ${emp.overtimeHours}h extras en el período (${emp.totalHours}h totales), superando el umbral de 10h.`,
        suggestion:
          "Valida las autorizaciones de horas extras y revisa la distribución de turnos del equipo.",
      });
    } else if (emp.totalHours >= highHoursThreshold) {
      alerts.push({
        severity: "HIGH",
        type: "EXCESSIVE_HOURS",
        employeeId: emp.employeeId,
        description: `Supera las ${highHoursThreshold}h acumuladas en el período (${emp.totalHours}h en ${emp.shiftsCount} turnos).`,
        suggestion:
          "Confirma que no existan turnos duplicados o errores en las horas de entrada/salida.",
      });
    }

    if (emp.nocturnalHours > 40) {
      alerts.push({
        severity: "MEDIUM",
        type: "HIGH_NIGHT_SURCHARGE",
        employeeId: emp.employeeId,
        description: `Concentra ${emp.nocturnalHours}h nocturnas con recargo del 35% en el período (umbral: 40h).`,
        suggestion:
          "Evalúa rotar los cierres nocturnos entre el equipo para equilibrar fatiga y costo de nómina.",
      });
    }

    if (emp.distinctLocationsCount >= 3) {
      alerts.push({
        severity: "MEDIUM",
        type: "MULTI_LOCATION_ROTATION",
        employeeId: emp.employeeId,
        description: `Registró turnos en ${emp.distinctLocationsCount} sedes distintas durante el período.`,
        suggestion:
          "Confirma que los centros de costos asignados a cada turno correspondan a la sede real laborada.",
      });
    }

    if (emp.shiftsCount === 0 && emp.restDaysCount === 0) {
      alerts.push({
        severity: "LOW",
        type: "NO_SHIFTS_RECORDED",
        employeeId: emp.employeeId,
        description:
          "Colaborador activo sin turnos ni descansos registrados en este período.",
        suggestion:
          "Confirma si estuvo en vacaciones, incapacidad o si aún falta cargar sus turnos antes del cierre.",
      });
    }
  }

  if (alerts.length === 0) {
    alerts.push({
      severity: "LOW",
      type: "PAYROLL_HEALTHY",
      employeeId: "GENERAL",
      description: `Se auditaron ${summaries.length} colaborador(es) en el período ${period} sin detectar anomalías críticas ni excesos de recargos.`,
      suggestion:
        "La nómina presenta parámetros consistentes y está lista para proceder con el cierre.",
    });
  }

  const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  return alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

/**
 * Audita un período de nómina (pre-cierre):
 * - Anonimiza el payload (solo employeeId, sin nombre, cédula, correo ni salario).
 * - Usa caché SHA-256 en AiAuditCache para evitar llamadas repetidas a la IA.
 * - Si la IA falla o da timeout, no guarda nada en caché y propaga el error.
 */
export async function auditPayrollPeriod(
  companyId: string | null | undefined,
  year: number,
  month: number,
  period: PayrollPeriodCode = "Q1"
): Promise<PayrollAuditResult> {
  const normalizedCompanyId = companyId?.trim() || "default";
  const isQ1 = period === "Q1";
  const isQ2 = period === "Q2";
  const startDay = isQ2 ? 16 : 1;
  const endDay = isQ1 ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

  const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

  const employees = await prisma.employee.findMany({
    where: { isActive: true },
    orderBy: { id: "asc" },
    include: {
      workLogs: {
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        orderBy: { date: "asc" },
      },
    },
  });

  // Resumen estrictamente anonimizado: NUNCA incluye name, documentNumber, email ni baseSalary
  const summaries: AnonymizedEmployeePeriodSummary[] = employees.map((emp) => {
    let totalHours = 0;
    let overtimeHours = 0;
    let nocturnalHours = 0;
    let holidayHours = 0;
    let shiftsCount = 0;
    let restDaysCount = 0;
    let weekendPartidoCount = 0;

    const workedDates: string[] = [];
    const locationIds = new Set<string>();

    for (const log of emp.workLogs) {
      const isoDate = new Date(log.date).toISOString().split("T")[0];

      if (log.shiftType === "DESCANSO") {
        restDaysCount += 1;
        continue;
      }

      shiftsCount += 1;
      workedDates.push(isoDate);
      if (log.locationId) {
        locationIds.add(log.locationId);
      }

      const dayInfo = isColombianHolidayOrSunday(isoDate);
      if (
        log.shiftType === "PARTIDO" &&
        (dayInfo.isSaturday || dayInfo.isSunday || dayInfo.isHoliday)
      ) {
        weekendPartidoCount += 1;
      }

      const nextDayHoliday = isNextDayHolidayOrSunday(isoDate);
      const breakdown = calculateDetailedShiftHours(
        log.startTime1,
        log.endTime1,
        log.startTime2,
        log.endTime2,
        log.isHoliday,
        nextDayHoliday
      );

      totalHours += log.hoursWorked;
      overtimeHours +=
        breakdown.extraDayHours +
        breakdown.extraNightHours +
        breakdown.extraHolidayDayHours +
        breakdown.extraHolidayNightHours;
      nocturnalHours +=
        breakdown.nightSurchargeHours +
        breakdown.holidayNightHours +
        breakdown.extraNightHours +
        breakdown.extraHolidayNightHours;
      if (log.isHoliday) {
        holidayHours += log.hoursWorked;
      }
    }

    return {
      employeeId: emp.id,
      role: emp.role,
      shiftsCount,
      restDaysCount,
      totalHours: Number(totalHours.toFixed(2)),
      overtimeHours: Number(overtimeHours.toFixed(2)),
      nocturnalHours: Number(nocturnalHours.toFixed(2)),
      holidayHours: Number(holidayHours.toFixed(2)),
      maxConsecutiveWorkDays: computeMaxConsecutiveDays(workedDates),
      distinctLocationsCount: locationIds.size,
      weekendPartidoCount,
    };
  });

  const periodKey = `${year}-${String(month).padStart(2, "0")}-${period}`;
  const payloadForAI = {
    companyId: normalizedCompanyId,
    period: periodKey,
    employeesCount: summaries.length,
    employees: summaries,
  };

  const inputHash = computeSha256(payloadForAI);
  const cacheKey = `audit:${normalizedCompanyId}:${periodKey}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // TTL 30 días

  // 1. Verificar caché por hash SHA-256 ignorando entradas expiradas
  const cached = await prisma.aiAuditCache.findFirst({
    where: {
      cacheKey,
      expiresAt: { gt: now },
    },
  });

  if (cached && cached.inputHash === inputHash) {
    const parsedCached = PayrollAuditResponseSchema.safeParse(cached.payload);
    if (parsedCached.success) {
      return {
        alerts: parsedCached.data.alerts,
        source: "cache",
        inputHash,
      };
    }
  }

  // 2. Invocar proveedor de IA (si falla o da timeout, propaga error sin escribir caché)
  const aiClient = getAIProvider();
  const rawResult = await aiClient.generateStructuredJSON<{ alerts: PayrollAuditAlert[] }>({
    systemPrompt: AUDIT_SYSTEM_PROMPT,
    userPrompt: `Audita el siguiente resumen anonimizado de nómina pre-cierre:\n${JSON.stringify(payloadForAI, null, 2)}`,
    schemaName: "payroll_audit_alerts",
    jsonSchema: AUDIT_JSON_SCHEMA,
    mockResponse: () => ({
      alerts: buildDeterministicAuditAlerts(summaries, period),
    }),
  });

  const parsed = PayrollAuditResponseSchema.safeParse(rawResult);
  const alerts = parsed.success
    ? parsed.data.alerts
    : buildDeterministicAuditAlerts(summaries, period);

  // 3. Persistir resultado en caché por hash con TTL de 30 días
  await prisma.aiAuditCache.upsert({
    where: { cacheKey },
    update: {
      inputHash,
      payload: { alerts },
      expiresAt,
    },
    create: {
      cacheKey,
      kind: "AUDIT_PERIOD",
      inputHash,
      payload: { alerts },
      expiresAt,
    },
  });

  return {
    alerts,
    source: "ai",
    inputHash,
  };
}
