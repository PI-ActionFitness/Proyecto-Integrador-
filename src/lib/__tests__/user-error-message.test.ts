import { describe, expect, it } from "vitest";
import { toUserErrorMessage } from "../user-error-message";

describe("toUserErrorMessage", () => {
  it("muestra el mensaje propio y oculta errores internos", () => {
    expect(toUserErrorMessage(new Error("La quincena ya está pagada"))).toBe("La quincena ya está pagada");
    expect(toUserErrorMessage(new Error("PrismaClientKnownRequestError"))).toBe("Ocurrió un error, intenta de nuevo");
    expect(toUserErrorMessage(new Error("HTTP 500"))).toBe("Ocurrió un error, intenta de nuevo");
    expect(toUserErrorMessage("texto")).toBe("Ocurrió un error, intenta de nuevo");
  });
});

import { errorCodeOf, errorMessageOf } from "../user-error-message";

describe("errorMessageOf / errorCodeOf", () => {
  it("leen message y code de cualquier objeto, como err?.message", () => {
    expect(errorMessageOf(new Error("x"))).toBe("x");
    expect(errorMessageOf({ message: "de un objeto" })).toBe("de un objeto");
    expect(errorMessageOf(null)).toBe("");
    expect(errorMessageOf("texto")).toBe("");
    expect(errorCodeOf({ code: "P2002" })).toBe("P2002");
    expect(errorCodeOf(new Error("sin código"))).toBeUndefined();
  });

  it("toUserErrorMessage admite un texto de respaldo propio", () => {
    expect(toUserErrorMessage(new Error("HTTP 500"), "Error al procesar el archivo")).toBe("Error al procesar el archivo");
  });
});
