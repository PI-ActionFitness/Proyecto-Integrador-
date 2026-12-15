import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { parseShiftFromText, MAX_AI_SHIFT_TEXT_LENGTH } from "../parseShift";
import { getAIProvider } from "../client";

describe("AI Shift Parser (mock mode)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AI_PROVIDER = "mock";
    process.env.AI_MOCK = "true";
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("interpreta un turno PARTIDO con dos rangos en formato 12h", async () => {
    const result = await parseShiftFromText(
      "Hoy entré 5:20 am salí 9:35 am, volví 5:10 pm a 8:20 pm"
    );

    expect(result.shiftType).toBe("PARTIDO");
    expect(result.startTime1).toBe("05:20");
    expect(result.endTime1).toBe("09:35");
    expect(result.startTime2).toBe("17:10");
    expect(result.endTime2).toBe("20:20");
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
    expect(result.notes).toBeTruthy();
  });

  it("interpreta un turno AM con un solo rango en la mañana", async () => {
    const result = await parseShiftFromText("Trabajé de 6:00 am a 2:00 pm");

    expect(result.shiftType).toBe("AM");
    expect(result.startTime1).toBe("06:00");
    expect(result.endTime1).toBe("14:00");
    expect(result.startTime2).toBeNull();
    expect(result.endTime2).toBeNull();
  });

  it("interpreta un turno PM con un solo rango en la tarde", async () => {
    const result = await parseShiftFromText("Entré a las 1:00 pm y salí a las 9:00 pm");

    expect(result.shiftType).toBe("PM");
    expect(result.startTime1).toBe("13:00");
    expect(result.endTime1).toBe("21:00");
    expect(result.startTime2).toBeNull();
    expect(result.endTime2).toBeNull();
  });

  it("interpreta un día de DESCANSO correctamente", async () => {
    const result = await parseShiftFromText("Hoy tuve día de descanso");

    expect(result.shiftType).toBe("DESCANSO");
    expect(result.startTime1).toBe("00:00");
    expect(result.endTime1).toBe("00:00");
    expect(result.startTime2).toBeNull();
    expect(result.endTime2).toBeNull();
  });

  it("devuelve shiftType null y baja confianza cuando no hay horarios claros", async () => {
    const result = await parseShiftFromText("Hola, buenos días a todos");

    expect(result.shiftType).toBeNull();
    expect(result.startTime1).toBeNull();
    expect(result.endTime1).toBeNull();
    expect(result.confidence).toBeLessThanOrEqual(0.3);
  });

  it("rechaza texto vacío o que supere el límite de 500 caracteres", async () => {
    await expect(parseShiftFromText("   ")).rejects.toThrow(/vacío/i);
    await expect(
      parseShiftFromText("a".repeat(MAX_AI_SHIFT_TEXT_LENGTH + 1))
    ).rejects.toThrow(/500/);
  });

  it("hace fallback automático a mock cuando falta la API Key o AI_MOCK=true", () => {
    process.env.AI_MOCK = "false";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "";
    expect(getAIProvider().name).toBe("mock");

    process.env.AI_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "";
    expect(getAIProvider().name).toBe("mock");

    process.env.AI_MOCK = "true";
    process.env.AI_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "fake-key-should-be-ignored";
    expect(getAIProvider().name).toBe("mock");
  });
});
