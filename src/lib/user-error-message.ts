// Mensaje de error apto para el usuario: oculta errores internos de Prisma o 500.
export function toUserErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : "";
  return message && !message.includes("Prisma") && !message.includes("500")
    ? message
    : "Ocurrió un error, intenta de nuevo";
}
