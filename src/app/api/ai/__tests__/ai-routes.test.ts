import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as auditPeriodPOST } from "../audit-period/route";
import { POST as explainPayslipPOST } from "../explain-payslip/route";
import { resetAiRateLimits } from "@/infrastructure/ai/rateLimit";
import { AITimeoutError } from "@/infrastructure/ai/client";

const { getServerSessionMock, auditPayrollPeriodMock, explainPayslipMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
  auditPayrollPeriodMock: vi.fn(),
  explainPayslipMock: vi.fn(),
}));

vi.mock("next-auth/next", () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/infrastructure/ai/auditPayroll", () => ({
  auditPayrollPeriod: auditPayrollPeriodMock,
}));

vi.mock("@/infrastructure/ai/explainPayslip", () => ({
  explainPayslip: explainPayslipMock,
}));

function makeRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Integración API IA: rate limiting (429), multi-tenant y timeout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAiRateLimits();
  });

  it("POST /api/ai/audit-period devuelve 429 en la 6ta llamada por hora para la misma empresa", async () => {
    getServerSessionMock.mockResolvedValue({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });

    auditPayrollPeriodMock.mockResolvedValue({
      alerts: [
        {
          severity: "LOW",
          type: "PAYROLL_HEALTHY",
          employeeId: "GENERAL",
          description: "Sin anomalías",
          suggestion: "Listo para cerrar",
        },
      ],
      source: "cache",
      inputHash: "abc123",
    });

    for (let i = 0; i < 5; i++) {
      const res = await auditPeriodPOST(
        makeRequest("http://localhost:3000/api/ai/audit-period", {
          year: 2026,
          month: 10,
          period: "Q1",
        })
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.source).toBe("cache");
    }

    const sixth = await auditPeriodPOST(
      makeRequest("http://localhost:3000/api/ai/audit-period", {
        year: 2026,
        month: 10,
        period: "Q1",
      })
    );
    expect(sixth.status).toBe(429);
    const sixthJson = await sixth.json();
    expect(sixthJson.success).toBe(false);
    expect(sixthJson.error).toMatch(/límite/i);
  });

  it("POST /api/ai/audit-period bloquea SUPER_ADMIN y companyId ajeno con 403", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-super", role: "SUPER_ADMIN", companyId: "comp-root" },
    });

    const superRes = await auditPeriodPOST(
      makeRequest("http://localhost:3000/api/ai/audit-period", {
        year: 2026,
        month: 10,
        period: "Q1",
        companyId: "comp-other",
      })
    );
    expect(superRes.status).toBe(403);

    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });

    const crossTenantRes = await auditPeriodPOST(
      makeRequest("http://localhost:3000/api/ai/audit-period", {
        year: 2026,
        month: 10,
        period: "Q1",
        companyId: "comp-2",
      })
    );
    expect(crossTenantRes.status).toBe(403);
  });

  it("POST /api/ai/audit-period devuelve 504 y mensaje claro cuando la IA da timeout", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-timeout" },
    });
    auditPayrollPeriodMock.mockRejectedValueOnce(new AITimeoutError());

    const res = await auditPeriodPOST(
      makeRequest("http://localhost:3000/api/ai/audit-period", {
        year: 2026,
        month: 10,
        period: "Q1",
      })
    );
    expect(res.status).toBe(504);
    const json = await res.json();
    expect(json).toEqual({
      success: false,
      error: "La IA no respondió a tiempo. Intenta de nuevo.",
    });
  });

  it("POST /api/ai/explain-payslip devuelve 429 en la 4ta llamada diaria por employeeId y bloquea otro empleado con 403", async () => {
    // 1. EMPLOYEE intentando consultar otro employeeId -> 403
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-emp", role: "EMPLOYEE", employeeId: "emp-own" },
    });
    const forbidden = await explainPayslipPOST(
      makeRequest("http://localhost:3000/api/ai/explain-payslip", {
        employeeId: "emp-other",
        year: 2026,
        month: 10,
        period: "Q1",
      })
    );
    expect(forbidden.status).toBe(403);

    // 2. 3 llamadas válidas -> 200, 4ta -> 429
    getServerSessionMock.mockResolvedValue({
      user: { id: "u-emp", role: "EMPLOYEE", employeeId: "emp-own" },
    });
    explainPayslipMock.mockResolvedValue({
      explanation: "Explicación clara del desprendible.",
      periodLabel: "Quincena 1 (1-15 Octubre 2026)",
      provider: "mock",
      source: "cache",
      inputHash: "hash-1",
      ratios: {},
    });

    for (let i = 0; i < 3; i++) {
      const res = await explainPayslipPOST(
        makeRequest("http://localhost:3000/api/ai/explain-payslip", {
          employeeId: "emp-own",
          year: 2026,
          month: 10,
          period: "Q1",
        })
      );
      expect(res.status).toBe(200);
    }

    const fourth = await explainPayslipPOST(
      makeRequest("http://localhost:3000/api/ai/explain-payslip", {
        employeeId: "emp-own",
        year: 2026,
        month: 10,
        period: "Q1",
      })
    );
    expect(fourth.status).toBe(429);
    const fourthJson = await fourth.json();
    expect(fourthJson.success).toBe(false);
    expect(fourthJson.error).toMatch(/límite/i);
  });
});
