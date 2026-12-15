import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { explainPayslip } from "../explainPayslip";
import * as aiClientModule from "../client";

const { findUniqueMock, findManyWorkLogsMock, cacheFindUniqueMock, cacheUpsertMock } =
  vi.hoisted(() => ({
    findUniqueMock: vi.fn(),
    findManyWorkLogsMock: vi.fn(),
    cacheFindUniqueMock: vi.fn(),
    cacheUpsertMock: vi.fn(),
  }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findUnique: findUniqueMock,
    },
    workLog: {
      findMany: findManyWorkLogsMock,
    },
    aiAuditCache: {
      findUnique: cacheFindUniqueMock,
      upsert: cacheUpsertMock,
    },
  },
}));

describe("Módulo B: Explicador de Desprendibles (caché, anonimización y mock)", () => {
  const originalEnv = { ...process.env };
  const memoryCache = new Map<string, { inputHash: string; payload: unknown }>();

  beforeEach(() => {
    vi.clearAllMocks();
    memoryCache.clear();
    process.env.AI_PROVIDER = "mock";
    process.env.AI_MOCK = "true";
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    cacheFindUniqueMock.mockImplementation(async ({ where }: { where: { cacheKey: string } }) => {
      const entry = memoryCache.get(where.cacheKey);
      return entry ? { cacheKey: where.cacheKey, ...entry } : null;
    });

    cacheUpsertMock.mockImplementation(
      async ({
        where,
        create,
      }: {
        where: { cacheKey: string };
        create: { inputHash: string; payload: unknown };
      }) => {
        memoryCache.set(where.cacheKey, {
          inputHash: create.inputHash,
          payload: create.payload,
        });
        return { cacheKey: where.cacheKey, ...create };
      }
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("envía solo porcentajes/ratios anonimizados (sin nombre, cédula ni salario absoluto) y cachea la segunda llamada", async () => {
    findUniqueMock.mockResolvedValue({
      id: "emp-1",
      name: "Milton Daniel Escamilla",
      documentNumber: "1127595941",
      role: "COACH",
      baseSalary: 1750905,
    });

    findManyWorkLogsMock.mockResolvedValue([
      {
        id: "wl-1",
        date: new Date(Date.UTC(2026, 9, 5)),
        shiftType: "PM",
        startTime1: "13:00",
        endTime1: "21:00",
        startTime2: null,
        endTime2: null,
        hoursWorked: 8,
        totalPayment: 72500,
        isHoliday: false,
      },
    ]);

    let capturedPrompt = "";
    const generateText = vi.fn(async (req: { userPrompt: string; mockResponse: () => string }) => {
      capturedPrompt = req.userPrompt;
      return req.mockResponse();
    });

    vi.spyOn(aiClientModule, "getAIProvider").mockReturnValue({
      name: "mock",
      generateStructuredJSON: vi.fn(),
      generateText,
    });

    const first = await explainPayslip("emp-1", 2026, 10, "Q1");
    expect(first.source).toBe("ai");
    expect(first.ratios.ibcRatio).toBeGreaterThanOrEqual(1);
    expect(first.ratios.recargoNocturnoPorcentaje).toBeGreaterThan(0);
    expect(first.explanation).toContain("IBC");
    expect(first.explanation).toContain("Auxilio de Transporte");

    // Verificación estricta de anonimización
    expect(capturedPrompt).toContain("ibcRatio");
    expect(capturedPrompt).toContain("recargoNocturnoPorcentaje");
    expect(capturedPrompt).not.toContain("Milton Daniel Escamilla");
    expect(capturedPrompt).not.toContain("1127595941");
    expect(capturedPrompt).not.toContain("1750905");

    // Segunda llamada con mismos datos -> caché
    const second = await explainPayslip("emp-1", 2026, 10, "Q1");
    expect(second.source).toBe("cache");
    expect(second.explanation).toBe(first.explanation);
    expect(generateText).toHaveBeenCalledTimes(1);
  });

  it("lanza error controlado si el colaborador no existe", async () => {
    findUniqueMock.mockResolvedValueOnce(null);

    await expect(explainPayslip("inexistente", 2026, 10, "Q1")).rejects.toThrow(
      /no encontrado/i
    );
  });
});
