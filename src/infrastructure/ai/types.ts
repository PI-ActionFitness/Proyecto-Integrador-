import { z } from "zod";

export type AIProviderName = "mock" | "gemini" | "openai";

export type AIResponseSource = "cache" | "ai";

export type PayrollPeriodCode = "Q1" | "Q2" | "ALL";

export type AuditSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const PayrollAuditAlertSchema = z.object({
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  type: z.string().min(1),
  employeeId: z.string().min(1),
  description: z.string().min(1),
  suggestion: z.string().min(1),
});

export type PayrollAuditAlert = z.infer<typeof PayrollAuditAlertSchema>;

export const PayrollAuditResponseSchema = z.object({
  alerts: z.array(PayrollAuditAlertSchema),
});

export interface PayrollAuditResult {
  alerts: PayrollAuditAlert[];
  source: AIResponseSource;
  inputHash: string;
}

/**
 * Resumen estrictamente anonimizado por empleado (sin nombre, cédula, correo ni salario).
 */
export interface AnonymizedEmployeePeriodSummary {
  employeeId: string;
  role: string;
  shiftsCount: number;
  restDaysCount: number;
  totalHours: number;
  overtimeHours: number;
  nocturnalHours: number;
  holidayHours: number;
  maxConsecutiveWorkDays: number;
  distinctLocationsCount: number;
  weekendPartidoCount: number;
}

/**
 * Proporciones y porcentajes anonimizados del desprendible (sin salario absoluto ni PII).
 */
export interface AnonymizedPayslipRatios {
  periodLabel: string;
  shiftsCount: number;
  totalHours: number;
  ibcRatio: number;
  recargoNocturnoPorcentaje: number;
  horasExtrasPorcentaje: number;
  recargoFestivoPorcentaje: number;
  diaExtraPorcentaje: number;
  auxilioTransportePorcentaje: number;
  saludPorcentaje: number;
  pensionPorcentaje: number;
  totalDeduccionesPorcentaje: number;
  netoPorcentaje: number;
  aplicaAuxilioTransporte: boolean;
}

export interface PayslipExplanationResult {
  explanation: string;
  periodLabel: string;
  provider: AIProviderName;
  source: AIResponseSource;
  inputHash: string;
  ratios: AnonymizedPayslipRatios;
}

export interface StructuredJsonRequest<T> {
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  mockResponse: () => T;
}

export interface TextGenerationRequest {
  systemPrompt: string;
  userPrompt: string;
  mockResponse: () => string;
}

export interface AIClient {
  readonly name: AIProviderName;
  generateStructuredJSON<T>(request: StructuredJsonRequest<T>): Promise<unknown>;
  generateText(request: TextGenerationRequest): Promise<string>;
}
