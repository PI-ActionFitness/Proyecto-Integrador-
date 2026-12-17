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
