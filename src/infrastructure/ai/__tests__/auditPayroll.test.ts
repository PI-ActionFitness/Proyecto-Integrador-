import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { auditPayrollPeriod, buildDeterministicAuditAlerts } from "../auditPayroll";
import * as aiClientModule from "../client";
import { AITimeoutError } from "../client";

const { findManyMock, cacheFindFirstMock, cacheUpsertMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  cacheFindFirstMock: vi.fn(),
  cacheUpsertMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findMany: findManyMock,
    },
    aiAuditCache: {
      findFirst: cacheFindFirstMock,
      upsert: cacheUpsertMock,
    },
  },
}));

describe("Módulo A: Auditor de Nómina Pre-Cierre (caché, anonimización y mock)", () => {
  const originalEnv = { ...process.env };
  const memoryCache = new Map<string, { inputHash: string; payload: unknown; expiresAt: Date }>();

  beforeEach(() => {
    vi.clearAllMocks();
    memoryCache.clear();
    process.env.AI_PROVIDER = "mock";
    process.env.AI_MOCK = "true";
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    cacheFindFirstMock.mockImplementation(
      async ({ where }: { where: { cacheKey: string; expiresAt?: { gt: Date } } }) => {
        const entry = memoryCache.get(where.cacheKey);
        if (!entry) return null;
        if (where.expiresAt?.gt && entry.expiresAt <= where.expiresAt.gt) {
          return null;
        }
        return { cacheKey: where.cacheKey, ...entry };
      }
    );

    cacheUpsertMock.mockImplementation(
      async ({
        where,
        create,
      }: {
        where: { cacheKey: string };
        create: { inputHash: string; payload: unknown; expiresAt: Date };
      }) => {
        memoryCache.set(where.cacheKey, {
          inputHash: create.inputHash,
          payload: create.payload,
          expiresAt: create.expiresAt,
        });
        return { cacheKey: where.cacheKey, ...create };
      }
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("genera alertas por employeeId (overtimeHours > 10 HIGH, nocturnalHours > 40 MEDIUM, 7 días CRITICAL)", () => {
    const alerts = buildDeterministicAuditAlerts(
      [
        {
          employeeId: "emp-1",
          role: "COACH",
          shiftsCount: 10,
          restDaysCount: 0,
          totalHours: 90,
          overtimeHours: 12, // > 10 -> HIGH
          nocturnalHours: 42, // > 40 -> MEDIUM
          holidayHours: 0,
          maxConsecutiveWorkDays: 7, // >= 7 -> CRITICAL
          distinctLocationsCount: 1,
          weekendPartidoCount: 0,
        },
      ],
      "Q1"
    );

    expect(alerts.some((a) => a.severity === "CRITICAL" && a.type === "NO_REST_STREAK" && a.employeeId === "emp-1")).toBe(true);
    expect(alerts.some((a) => a.severity === "HIGH" && a.type === "OVERTIME_ANOMALY" && a.employeeId === "emp-1")).toBe(true);
    expect(alerts.some((a) => a.severity === "MEDIUM" && a.type === "HIGH_NIGHT_SURCHARGE" && a.employeeId === "emp-1")).toBe(true);
  });

  it("usa caché por hash SHA-256: la segunda llamada devuelve source: 'cache' sin volver a llamar a la IA", async () => {
    const sampleEmployees = [
      {
        id: "emp-cache-1",
        name: "Milton Daniel Escamilla",
        documentNumber: "1127595941",
        role: "COACH",
        baseSalary: 1750905,
        isActive: true,
        workLogs: [
          {
            id: "wl-1",
            date: new Date(Date.UTC(2026, 9, 2)),
            shiftType: "AM",
            startTime1: "05:00",
            endTime1: "13:00",
            startTime2: null,
            endTime2: null,
            hoursWorked: 8,
            totalPayment: 70000,
            isHoliday: false,
            locationId: "loc-1",
          },
        ],
      },
    ];

    findManyMock.mockResolvedValue(sampleEmployees);

    const generateStructuredJSON = vi.fn(async (req: { mockResponse: () => unknown }) =>
      req.mockResponse()
    );
    vi.spyOn(aiClientModule, "getAIProvider").mockReturnValue({
      name: "mock",
      generateStructuredJSON,
      generateText: vi.fn(),
    });

    const first = await auditPayrollPeriod("company-1", 2026, 10, "Q1");
    expect(first.source).toBe("ai");
    expect(generateStructuredJSON).toHaveBeenCalledTimes(1);

    const second = await auditPayrollPeriod("company-1", 2026, 10, "Q1");
    expect(second.source).toBe("cache");
    expect(second.alerts).toEqual(first.alerts);
    expect(generateStructuredJSON).toHaveBeenCalledTimes(1);
  });

  it("anonimiza el payload enviado al modelo: nunca incluye name ni documentNumber", async () => {
    findManyMock.mockResolvedValueOnce([
      {
        id: "emp-secret-id",
        name: "Milton Daniel Escamilla",
        documentNumber: "1127595941",
        role: "COACH",
        baseSalary: 1750905,
        isActive: true,
        workLogs: [],
      },
    ]);

    let capturedPrompt = "";
    vi.spyOn(aiClientModule, "getAIProvider").mockReturnValue({
      name: "mock",
      generateStructuredJSON: vi.fn(async (req: { userPrompt: string; mockResponse: () => unknown }) => {
        capturedPrompt = req.userPrompt;
        return req.mockResponse();
      }),
      generateText: vi.fn(),
    });

    await auditPayrollPeriod("company-1", 2026, 10, "Q1");

    expect(capturedPrompt).toContain("emp-secret-id");
    expect(capturedPrompt).not.toContain("Milton Daniel Escamilla");
    expect(capturedPrompt).not.toContain("1127595941");
    expect(capturedPrompt).not.toContain("1750905");
  });

  it("si la IA da timeout, propaga AITimeoutError y no guarda nada en caché", async () => {
    findManyMock.mockResolvedValueOnce([
      {
        id: "emp-timeout",
        name: "Laura Torres",
        documentNumber: "999999999",
        role: "ASESOR",
        baseSalary: 1750905,
        isActive: true,
        workLogs: [],
      },
    ]);

    vi.spyOn(aiClientModule, "getAIProvider").mockReturnValue({
      name: "gemini",
      generateStructuredJSON: vi.fn().mockRejectedValue(new AITimeoutError()),
      generateText: vi.fn(),
    });

    await expect(auditPayrollPeriod("company-1", 2026, 10, "Q1")).rejects.toThrow(
      "La IA no respondió a tiempo. Intenta de nuevo."
    );
    expect(cacheUpsertMock).not.toHaveBeenCalled();
  });
});
