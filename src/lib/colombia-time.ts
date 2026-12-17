// Fecha "de hoy" en Colombia (UTC−5 fijo, sin horario de verano desde 1993).
// Usar en lugar de toISOString(), que adelanta el día desde las 19:00 hora local.
const COLOMBIA_OFFSET_MS = 5 * 60 * 60 * 1000;

function colombiaClock(now: Date): Date {
  return new Date(now.getTime() - COLOMBIA_OFFSET_MS);
}

// "YYYY-MM-DD" del día en curso en Colombia.
export function todayInColombia(now: Date = new Date()): string {
  return colombiaClock(now).toISOString().slice(0, 10);
}

export function colombiaYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
} {
  const clock = colombiaClock(now);
  return { year: clock.getUTCFullYear(), month: clock.getUTCMonth() + 1 };
}
