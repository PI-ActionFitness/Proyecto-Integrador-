import { z } from "zod";

export type ParsedShiftType = "AM" | "PM" | "PARTIDO" | "DESCANSO" | null;

export interface ParsedShift {
  shiftType: ParsedShiftType;
  startTime1: string | null;
  endTime1: string | null;
  startTime2: string | null;
  endTime2: string | null;
  confidence: number;
  notes: string;
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ParsedShiftSchema = z.object({
  shiftType: z.enum(["AM", "PM", "PARTIDO", "DESCANSO"]).nullable(),
  startTime1: z
    .string()
    .regex(TIME_24H_REGEX, "Formato de hora inválido (esperado HH:mm)")
    .nullable(),
  endTime1: z
    .string()
    .regex(TIME_24H_REGEX, "Formato de hora inválido (esperado HH:mm)")
    .nullable(),
  startTime2: z
    .string()
    .regex(TIME_24H_REGEX, "Formato de hora inválido (esperado HH:mm)")
    .nullable(),
  endTime2: z
    .string()
    .regex(TIME_24H_REGEX, "Formato de hora inválido (esperado HH:mm)")
    .nullable(),
  confidence: z.number().min(0).max(1),
  notes: z.string(),
});

export type AIProviderName = "mock" | "gemini" | "openai";

export interface AIProvider {
  readonly name: AIProviderName;
  parseShift(text: string): Promise<unknown>;
}

export const AI_SHIFT_SYSTEM_PROMPT = `Eres un asistente de nómina para gimnasios (Nomiflex / Action Fitness Colombia).
Tu única tarea es interpretar una descripción en lenguaje natural de un turno laboral y devolver EXCLUSIVAMENTE un JSON válido con esta estructura exacta:
{
  "shiftType": "AM" | "PM" | "PARTIDO" | "DESCANSO" | null,
  "startTime1": "HH:mm" | null,
  "endTime1": "HH:mm" | null,
  "startTime2": "HH:mm" | null,
  "endTime2": "HH:mm" | null,
  "confidence": number (entre 0 y 1),
  "notes": string (resumen breve en español de lo interpretado o advertencias)
}

Reglas:
- Convierte todas las horas a formato 24 horas "HH:mm" (ej. "5:20 am" -> "05:20", "5:10 pm" -> "17:10", "8:20 pm" -> "20:20").
- Si detectas dos bloques horarios en el día, usa shiftType "PARTIDO" con startTime1/endTime1 y startTime2/endTime2.
- Si el texto indica día libre o descanso, usa shiftType "DESCANSO", startTime1 "00:00", endTime1 "00:00", startTime2 null, endTime2 null.
- Si detectas un solo rango horario que inicia antes de las 12:00, usa "AM"; si inicia a las 12:00 o después, usa "PM".
- Si no puedes identificar horas ni tipo de turno, devuelve shiftType null, horas null y confidence <= 0.3.
- Nunca inventes cálculos de nómina ni recargos; solo extrae el horario propuesto para confirmación humana.`;
