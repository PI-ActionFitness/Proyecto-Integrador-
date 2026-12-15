import { z } from "zod";

export type AIProviderName = "mock" | "gemini" | "openai";

export type PayrollPeriodCode = "Q1" | "Q2" | "ALL";

export type AuditSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export const PayrollAuditAlertSchema = z.object({
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  type: z.string().min(1),
  employeeName: z.string().min(1),
  description: z.string().min(1),
  suggestion: z.string().min(1),
});

export type PayrollAuditAlert = z.infer<typeof PayrollAuditAlertSchema>;

export const PayrollAuditResponseSchema = z.object({
  alerts: z.array(PayrollAuditAlertSchema),
});

export interface EmployeePeriodSummary {
  employeeId: string;
  employeeName: string;
  role: string;
  baseSalary: number;
  shiftsCount: number;
  restDaysCount: number;
  totalHours: number;
  overtimeHours: number;
  nightHours: number;
  holidayHours: number;
  totalPayment: number;
  maxConsecutiveWorkDays: number;
  distinctLocationsCount: number;
  weekendPartidoCount: number;
}

export interface PayslipBreakdown {
  employeeId: string;
  employeeName: string;
  role: string;
  periodLabel: string;
  basicSalary: number;
  ibc: number;
  transportAllowance: number;
  surchargesTotal: number;
  overtimeAmount: number;
  nightSurchargeAmount: number;
  holidayAmount: number;
  healthDeduction: number;
  pensionDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netPay: number;
  shiftsCount: number;
  totalHours: number;
}

export interface PayslipExplanationResult {
  explanation: string;
  periodLabel: string;
  provider: AIProviderName;
  breakdown: PayslipBreakdown;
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
