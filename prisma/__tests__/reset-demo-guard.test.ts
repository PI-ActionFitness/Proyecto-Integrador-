import { describe, expect, it } from "vitest";
import { evaluateResetGuard } from "../reset-demo-guard";

const URL = "postgresql://demo_user:s3cret@db.example.com:5432/planilla";
const TARGET = "demo_user@db.example.com/planilla";

describe("evaluateResetGuard", () => {
  it("permite el reset cuando la confirmación coincide con el destino", () => {
    expect(
      evaluateResetGuard({ databaseUrl: URL, confirmation: TARGET }),
    ).toEqual({ allowed: true, target: TARGET });
  });

  it("rechaza si no hay confirmación y muestra el destino sin contraseña", () => {
    const result = evaluateResetGuard({ databaseUrl: URL });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.reason).toContain(`RESET_DEMO_CONFIRM="${TARGET}"`);
      expect(result.reason).not.toContain("s3cret");
    }
  });

  it("rechaza si la confirmación apunta a otra base", () => {
    const result = evaluateResetGuard({
      databaseUrl: URL,
      confirmation: "demo_user@otra.example.com/planilla",
    });
    expect(result.allowed).toBe(false);
  });

  it.each([{ nodeEnv: "production" }, { vercelEnv: "production" }])(
    "rechaza en producción aunque la confirmación coincida (%o)",
    (env) => {
      const result = evaluateResetGuard({
        databaseUrl: URL,
        confirmation: TARGET,
        ...env,
      });
      expect(result.allowed).toBe(false);
      if (!result.allowed) expect(result.reason).toMatch(/producción/i);
    },
  );

  it("rechaza si DATABASE_URL no está definida", () => {
    expect(evaluateResetGuard({ confirmation: TARGET }).allowed).toBe(false);
  });

  it("rechaza si DATABASE_URL no es una URL válida", () => {
    expect(
      evaluateResetGuard({ databaseUrl: "no-es-una-url", confirmation: "x" })
        .allowed,
    ).toBe(false);
  });
});
