import { describe, expect, it } from "vitest";
import { companyRegistrationSchema, isValidNit } from "@/lib/company-registration";
import { validRegistration as valid } from "./fixtures";

describe("validación del registro de empresa", () => {
  it.each([
    ["900.123.456-8", true],
    ["900123456-8", true],
    ["900123456-7", false],
    ["900123456", false],
  ])("NIT %s → %s", (nit, ok) => {
    expect(isValidNit(nit)).toBe(ok);
  });

  it("acepta ciudad y teléfono vacíos", () => {
    expect(companyRegistrationSchema.safeParse({ ...valid, city: "", phone: "" }).success).toBe(true);
  });

  it.each(["corta1A", "sinmayuscula1", "SINMINUSCULA1", "SinNumeroAqui", "Aa1" + "ñ".repeat(40)])(
    "rechaza la contraseña %s",
    (password) => {
      expect(companyRegistrationSchema.safeParse({ ...valid, password }).success).toBe(false);
    },
  );

  it.each([
    [{ phone: "abc" }],
    [{ costCenterCode: "0 1" }],
    [{ locationName: "A" }],
    [{ companyName: " A " }],
    [{ email: "sin-arroba" }],
  ])("rechaza %o", (change) => {
    expect(companyRegistrationSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});
