import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getAIProvider, AITimeoutError } from "../client";
import { auditPayrollPeriod } from "../auditPayroll";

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

describe("Adaptadores reales de IA (Gemini y OpenAI) con fetch mockeado", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    cacheFindFirstMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("Gemini: envía responseSchema con formato correcto y parsea el JSON devuelto", async () => {
    process.env.AI_MOCK = "false";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.GEMINI_MODEL = "gemini-2.5-flash";

    const mockAlerts = {
      alerts: [
        {
          severity: "HIGH",
          type: "OVERTIME_ANOMALY",
          employeeId: "emp-123",
          description: "Exceso de horas extras",
          suggestion: "Revisar autorizaciones",
        },
      ],
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(mockAlerts) }],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const client = getAIProvider();
    expect(client.name).toBe("gemini");

    const schema = {
      type: "object",
      properties: { alerts: { type: "array" } },
      required: ["alerts"],
    };

    const parsed = await client.generateStructuredJSON({
      systemPrompt: "Sistema auditor",
      userPrompt: "Resumen anonimizado",
      schemaName: "payroll_audit_alerts",
      jsonSchema: schema,
      mockResponse: () => ({ alerts: [] }),
    });

    expect(parsed).toEqual(mockAlerts);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=test-gemini-key"
    );
    const body = JSON.parse(String(init?.body));
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema).toEqual(schema);
    expect(body.systemInstruction.parts[0].text).toBe("Sistema auditor");
    expect(body.contents[0].parts[0].text).toBe("Resumen anonimizado");
  });

  it("OpenAI: envía response_format json_schema estricto y parsea el JSON devuelto", async () => {
    process.env.AI_MOCK = "false";
    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "test-openai-key";
    process.env.OPENAI_MODEL = "gpt-4o-mini";

    const mockAlerts = {
      alerts: [
        {
          severity: "MEDIUM",
          type: "HIGH_NIGHT_SURCHARGE",
          employeeId: "emp-456",
          description: "Carga nocturna alta",
          suggestion: "Rotar cierres",
        },
      ],
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify(mockAlerts),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const client = getAIProvider();
    expect(client.name).toBe("openai");

    const schema = {
      type: "object",
      properties: { alerts: { type: "array" } },
      required: ["alerts"],
      additionalProperties: false,
    };

    const parsed = await client.generateStructuredJSON({
      systemPrompt: "Sistema auditor",
      userPrompt: "Resumen anonimizado",
      schemaName: "payroll_audit_alerts",
      jsonSchema: schema,
      mockResponse: () => ({ alerts: [] }),
    });

    expect(parsed).toEqual(mockAlerts);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe("https://api.openai.com/v1/chat/completions");
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-openai-key");

    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: {
        name: "payroll_audit_alerts",
        strict: true,
        schema,
      },
    });
  });

  it("Timeout (AbortError) en adaptador real dispara AITimeoutError y NO escribe en AiAuditCache", async () => {
    process.env.AI_MOCK = "false";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    findManyMock.mockResolvedValueOnce([
      {
        id: "emp-timeout-real",
        name: "Usuario Prueba",
        documentNumber: "12345678",
        role: "COACH",
        baseSalary: 1750905,
        isActive: true,
        workLogs: [],
      },
    ]);

    const abortErr = new Error("The operation was aborted");
    abortErr.name = "AbortError";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(abortErr);

    await expect(auditPayrollPeriod("company-1", 2026, 10, "Q1")).rejects.toThrow(
      AITimeoutError
    );
    expect(cacheUpsertMock).not.toHaveBeenCalled();
  });
});
