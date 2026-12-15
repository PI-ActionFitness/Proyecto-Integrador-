import { getAIProvider } from "./client";
import { ParsedShift, ParsedShiftSchema } from "./types";

export const MAX_AI_SHIFT_TEXT_LENGTH = 500;

/**
 * Interpreta una descripción de turno en lenguaje natural utilizando el proveedor de IA activo.
 * Valida estrictamente la salida con Zod y NUNCA persiste datos en base de datos.
 */
export async function parseShiftFromText(text: string): Promise<ParsedShift> {
  const cleanText = text.trim();

  if (!cleanText) {
    throw new Error("El texto del turno no puede estar vacío.");
  }

  if (cleanText.length > MAX_AI_SHIFT_TEXT_LENGTH) {
    throw new Error(
      `El texto excede el límite permitido de ${MAX_AI_SHIFT_TEXT_LENGTH} caracteres.`
    );
  }

  const provider = getAIProvider();
  const rawResult = await provider.parseShift(cleanText);
  const validated = ParsedShiftSchema.safeParse(rawResult);

  if (!validated.success) {
    throw new Error("La respuesta del proveedor de IA no cumple el esquema esperado.");
  }

  return validated.data;
}
