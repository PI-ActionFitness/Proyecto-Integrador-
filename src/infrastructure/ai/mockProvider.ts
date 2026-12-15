import { AIProvider, ParsedShift } from "./types";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function to24Hour(hour: number, minute: number, meridiem?: string): string | null {
  if (minute < 0 || minute > 59) return null;

  let h = hour;
  const period = meridiem?.toLowerCase().replace(/\./g, "").trim();

  if (period === "am" || period === "mañana" || period === "manana") {
    if (h < 1 || h > 12) return null;
    if (h === 12) h = 0;
  } else if (period === "pm" || period === "tarde" || period === "noche") {
    if (h < 1 || h > 12) return null;
    if (h !== 12) h += 12;
  } else {
    if (h < 0 || h > 23) return null;
  }

  return `${pad2(h)}:${pad2(minute)}`;
}

function extractTimes(text: string): string[] {
  // Soporta: "5:20 am", "5:20am", "05:20 a.m.", "17:10", "5 pm", "8 de la noche"
  const timeRegex =
    /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|de\s+la\s+(?:mañana|manana|tarde|noche))?\b/gi;

  const results: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = timeRegex.exec(text)) !== null) {
    const rawHour = Number(match[1]);
    const hasMinutes = match[2] !== undefined;
    const rawMinute = hasMinutes ? Number(match[2]) : 0;
    const rawMeridiem = match[3]?.trim();

    // Evitar capturar números sueltos que no son horas (ej. "2 bloques", "día 15")
    if (!hasMinutes && !rawMeridiem) {
      continue;
    }

    let normalizedMeridiem: string | undefined;
    if (rawMeridiem) {
      const lower = rawMeridiem.toLowerCase();
      if (lower.includes("a")) normalizedMeridiem = "am";
      if (lower.includes("p")) normalizedMeridiem = "pm";
      if (lower.includes("mañana") || lower.includes("manana")) normalizedMeridiem = "am";
      if (lower.includes("tarde") || lower.includes("noche")) normalizedMeridiem = "pm";
    }

    const formatted = to24Hour(rawHour, rawMinute, normalizedMeridiem);
    if (formatted) {
      results.push(formatted);
    }
  }

  return results;
}

function getHourFromTime(time: string): number {
  return Number(time.split(":")[0]);
}

export const mockProvider: AIProvider = {
  name: "mock",

  async parseShift(text: string): Promise<ParsedShift> {
    const normalized = text.trim();
    const lower = normalized
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    // 1. Detección de día de descanso / libre
    if (
      /\b(descanso|dia libre|libre|no trabaje|no labore|sin turno|off)\b/.test(lower)
    ) {
      return {
        shiftType: "DESCANSO",
        startTime1: "00:00",
        endTime1: "00:00",
        startTime2: null,
        endTime2: null,
        confidence: 0.94,
        notes: "Modo mock: se detectó un día de descanso o libre.",
      };
    }

    // 2. Extracción de horas explícitas
    const times = extractTimes(normalized);

    // 2a. Dos rangos horarios (>= 4 horas detectadas) -> PARTIDO
    if (times.length >= 4) {
      return {
        shiftType: "PARTIDO",
        startTime1: times[0],
        endTime1: times[1],
        startTime2: times[2],
        endTime2: times[3],
        confidence: 0.95,
        notes: `Modo mock: se detectaron dos bloques horarios (${times[0]}–${times[1]} y ${times[2]}–${times[3]}), clasificado como turno PARTIDO.`,
      };
    }

    // 2b. Un rango horario (2 o 3 horas detectadas) -> AM o PM
    if (times.length >= 2) {
      const start1 = times[0];
      const end1 = times[1];
      const startHour = getHourFromTime(start1);
      const isAfternoonMention = /\b(turno pm|tarde|noche)\b/.test(lower);
      const isMorningMention = /\b(turno am|manana)\b/.test(lower);

      let shiftType: "AM" | "PM" = startHour < 12 ? "AM" : "PM";
      if (isAfternoonMention && !isMorningMention && startHour >= 12) {
        shiftType = "PM";
      } else if (isMorningMention && !isAfternoonMention && startHour < 12) {
        shiftType = "AM";
      }

      return {
        shiftType,
        startTime1: start1,
        endTime1: end1,
        startTime2: null,
        endTime2: null,
        confidence: 0.9,
        notes: `Modo mock: se detectó un bloque horario (${start1}–${end1}), clasificado como turno ${shiftType}.`,
      };
    }

    // 3. Palabras clave de tipo de turno sin horas explícitas
    if (/\bpartido\b/.test(lower)) {
      return {
        shiftType: "PARTIDO",
        startTime1: "05:20",
        endTime1: "09:35",
        startTime2: "17:10",
        endTime2: "20:20",
        confidence: 0.75,
        notes: "Modo mock: se detectó mención a turno PARTIDO; se propuso el horario estándar de coaches para verificación.",
      };
    }

    if (/\b(turno\s+am|manana)\b/.test(lower)) {
      return {
        shiftType: "AM",
        startTime1: "05:00",
        endTime1: "13:00",
        startTime2: null,
        endTime2: null,
        confidence: 0.72,
        notes: "Modo mock: se detectó turno de mañana (AM) sin horas exactas; se propuso horario base 05:00–13:00.",
      };
    }

    if (/\b(turno\s+pm|tarde|noche)\b/.test(lower)) {
      return {
        shiftType: "PM",
        startTime1: "13:00",
        endTime1: "21:00",
        startTime2: null,
        endTime2: null,
        confidence: 0.72,
        notes: "Modo mock: se detectó turno de tarde/noche (PM) sin horas exactas; se propuso horario base 13:00–21:00.",
      };
    }

    // 4. Sin coincidencia clara
    return {
      shiftType: null,
      startTime1: null,
      endTime1: null,
      startTime2: null,
      endTime2: null,
      confidence: 0.2,
      notes: "Modo mock: no se detectaron horarios claros en el texto. Por favor especifica horas (ej. '5:20 am a 9:35 am') o completa el formulario manualmente.",
    };
  },
};
