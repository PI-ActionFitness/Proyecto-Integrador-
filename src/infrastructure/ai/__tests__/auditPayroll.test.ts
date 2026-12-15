import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { auditPayrollPeriod, buildDeterministicAuditAlerts } from "../auditPayroll";
import { getAIProviderName } from "../client";

const { findManyMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findMany: findManyMock,
    },
  },
}));

describe("Módulo A: Auditor de Nómina Pre-Cierre (mock mode)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AI_PROVIDER = "mock";
    process.env.AI_MOCK = "true";
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("detecta racha crítica de 7 días sin descanso, exceso de extras y rotación de sedes", async () => {
    const sevenConsecutiveLogs = Array.from({ length: 7 }, (_, i) => ({
      id: `log-${i}`,
      date: new Date(Date.UTC(2026, 9, i + 1)),
      shiftType: "AM",
      startTime1: "05:00",
      endTime1: "15:00", // 10h diarias -> 2h extras x 7 = 14h extras
      startTime2: null,
      endTime2: null,
      hoursWorked: 10,
      totalPayment: 110000,
      isHoliday: false,
      locationId: `loc-${(i % 3) + 1}`, // 3 sedes distintas
    }));

    findManyMock.mockResolvedValueOnce([
      {
        id: "emp-1",
        name: "Milton Daniel Escamilla",
        role: "COACH",
        baseSalary: 1750905,
        isActive: true,
        workLogs: sevenConsecutiveLogs,
      },
      {
        id: "emp-2",
        name: "María Elena Gómez",
        role: "ASEADOR",
        baseSalary: 1600000,
        isActive: true,
        workLogs: [],
      },
    ]);

    const alerts = await auditPayrollPeriod("company-1", 2026, 10, "Q1");

    expect(alerts.length).toBeGreaterThanOrEqual(4);
    expect(alerts.some((a) => a.severity === "CRITICAL" && a.type === "NO_REST_STREAK")).toBe(true);
    expect(alerts.some((a) => a.severity === "HIGH" && a.type === "OVERTIME_ANOMALY")).toBe(true);
    expect(alerts.some((a) => a.severity === "MEDIUM" && a.type === "MULTI_LOCATION_ROTATION")).toBe(true);
    expect(
      alerts.some(
        (a) =>
          a.severity === "LOW" &&
          a.type === "NO_SHIFTS_RECORDED" &&
          a.employeeName === "María Elena Gómez"
      )
    ).toBe(true);
    // Ordenadas de mayor a menor severidad
    expect(alerts[0].severity).toBe("CRITICAL");
  });

  it("devuelve alerta informativa PAYROLL_HEALTHY cuando no hay anomalías", () => {
    const alerts = buildDeterministicAuditAlerts(
      [
        {
          employeeId: "emp-ok",
          employeeName: "Laura Torres",
          role: "ASESOR",
          baseSalary: 1750905,
          shiftsCount: 6,
          restDaysCount: 1,
          totalHours: 48,
          overtimeHours: 0,
          nightHours: 4,
          holidayHours: 0,
          totalPayment: 420000,
          maxConsecutiveWorkDays: 5,
          distinctLocationsCount: 1,
          weekendPartidoCount: 0,
        },
      ],
      "Q1"
    );

    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe("LOW");
    expect(alerts[0].type).toBe("PAYROLL_HEALTHY");
  });

  it("hace fallback automático a mock cuando no existe API Key o AI_MOCK=true", () => {
    process.env.AI_MOCK = "false";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "";
    expect(getAIProviderName()).toBe("mock");

    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "";
    expect(getAIProviderName()).toBe("mock");

    process.env.AI_MOCK = "true";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-key";
    expect(getAIProviderName()).toBe("mock");
  });
});
