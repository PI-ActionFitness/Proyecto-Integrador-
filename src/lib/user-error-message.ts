const DEFAULT_ERROR_MESSAGE = "Ocurrió un error, intenta de nuevo";

// Equivale a `err?.message` sin `any`: el mensaje de cualquier objeto que lo tenga, o "".
export function errorMessageOf(err: unknown): string {
  if (typeof err === "object" && err !== null && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return "";
}

// Equivale a `err?.code` (p. ej. "P2002" de Prisma), o undefined.
export function errorCodeOf(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err && typeof err.code === "string") {
    return err.code;
  }
  return undefined;
}

// Mensaje de error apto para el usuario: oculta errores internos de Prisma o 500.
export function toUserErrorMessage(err: unknown, fallback: string = DEFAULT_ERROR_MESSAGE): string {
  const message = errorMessageOf(err);
  return message && !message.includes("Prisma") && !message.includes("500") ? message : fallback;
}
