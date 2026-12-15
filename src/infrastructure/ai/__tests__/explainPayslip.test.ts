import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { explainPayslip } from "../explainPayslip";
import { AUXILIO_TRANSPORTE_QUINCENAL } from "@/lib/constants";

const { findUniqueMock, findManyWorkLogsMock } = vi.hoisted(() => ({
  findUniqueMock: vi.fn(),
  findManyWorkLogsMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findUnique: findUniqueMock,
    },
    workLog: {
      findMany: findManyWorkLogsMock,
    },
  },
}));

describe("Módulo B: Explicador de Desprendibles (mock mode)", () => {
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

  it("calcula el desglose determinista (IBC sin auxilio de transporte) y genera explicación clara en español", async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: "emp-1",
      name: "Milton Daniel Escamilla",
      role: "COACH",
      baseSalary: 1750905, // <= 2 SMMLV -> aplica auxilio de transporte
    });

    findManyWorkLogsMock.mockResolvedValueOnce([
      {
        id: "wl-1",
        date: new Date(Date.UTC(2026, 9, 5)),
        shiftType: "PM",
        startTime1: "13:00",
        endTime1: "21:00", // 2h nocturnas (19:00-21:00)
        startTime2: null,
        endTime2: null,
        hoursWorked: 8,
        totalPayment: 72500,
        isHoliday: false,
      },
    ]);

    const result = await explainPayslip("emp-1", 2026, 10, "Q1");

    expect(result.provider).toBe("mock");
    expect(result.breakdown.basicSalary).toBe(Math.round(1750905 / 2));
    expect(result.breakdown.transportAllowance).toBe(AUXILIO_TRANSPORTE_QUINCENAL);
    // IBC = Básico + Recargos (NO incluye Auxilio de Transporte)
    expect(result.breakdown.ibc).toBe(
      result.breakdown.basicSalary + result.breakdown.surchargesTotal
    );
    expect(result.breakdown.healthDeduction).toBe(Math.round(result.breakdown.ibc * 0.04));
    expect(result.breakdown.pensionDeduction).toBe(Math.round(result.breakdown.ibc * 0.04));
    expect(result.breakdown.netPay).toBe(
      result.breakdown.basicSalary +
        result.breakdown.surchargesTotal +
        result.breakdown.transportAllowance -
        result.breakdown.totalDeductions
    );

    expect(result.explanation).toContain("Milton");
    expect(result.explanation).toContain("IBC");
    expect(result.explanation).toContain("Auxilio de Transporte");
    expect(result.explanation).toContain("Salud");
    expect(result.explanation).toContain("Pensión");
  });

  it("omite Auxilio de Transporte si el salario supera 2 SMMLV", async () => {
    findUniqueMock.mockResolvedValueOnce({
      id: "emp-high",
      name: "Carlos Gerente",
      role: "COACH_PRO",
      baseSalary: 5000000,
    });
    findManyWorkLogsMock.mockResolvedValueOnce([]);

    const result = await explainPayslip("emp-high", 2026, 10, "Q1");

    expect(result.breakdown.transportAllowance).toBe(0);
    expect(result.explanation).toContain("no aplica Auxilio de Transporte");
  });

  it("lanza error controlado si el colaborador no existe", async () => {
    findUniqueMock.mockResolvedValueOnce(null);

    await expect(explainPayslip("inexistente", 2026, 10, "Q1")).rejects.toThrow(
      /no encontrado/i
    );
  });
});
