import { z } from "zod";

// Mismas reglas que RegisterCompanyRequestDto del backend, que conserva la última palabra.
const NIT_PATTERN = /^([1-9][0-9]{5,9})-([0-9])$/;
const NIT_WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43];
const PASSWORD_MAX_BYTES = 72;

function parseNit(raw: string): { base: string; digit: number } | null {
  const match = NIT_PATTERN.exec(raw.replace(/[\s.]/g, ""));
  return match ? { base: match[1], digit: Number(match[2]) } : null;
}

// Dígito de verificación DIAN: módulo 11 con pesos desde la derecha.
function verificationDigit(base: string): number {
  const sum = [...base].reverse().reduce((total, digit, i) => total + Number(digit) * NIT_WEIGHTS[i], 0);
  const rest = sum % 11;
  return rest > 1 ? 11 - rest : rest;
}

export function isValidNit(raw: string): boolean {
  const nit = parseNit(raw);
  return nit !== null && verificationDigit(nit.base) === nit.digit;
}

export const companyRegistrationSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Escribe la razón social (mínimo 2 caracteres)")
    .max(150, "La razón social admite hasta 150 caracteres"),
  nit: z.string().trim().superRefine((value, ctx) => {
    if (!parseNit(value)) {
      ctx.addIssue({ code: "custom", message: "Escribe el NIT con su dígito de verificación, por ejemplo 900123456-8" });
    } else if (!isValidNit(value)) {
      ctx.addIssue({ code: "custom", message: "El dígito de verificación no coincide con el NIT" });
    }
  }),
  city: z.string().trim().max(100, "La ciudad admite hasta 100 caracteres"),
  phone: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => value === "" || /^\+?[0-9]{7,15}$/.test(value), "Escribe entre 7 y 15 números, con + opcional"),
  email: z.string().trim().toLowerCase().max(254, "El correo es demasiado largo").pipe(z.email("Escribe un correo válido")),
  password: z
    .string()
    .min(10, "Usa al menos 10 caracteres")
    .max(64, "Usa máximo 64 caracteres")
    .regex(/(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])/, "Incluye una mayúscula, una minúscula y un número")
    .refine(
      (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
      "La contraseña es demasiado larga: usa menos tildes o símbolos",
    ),
  locationName: z
    .string()
    .trim()
    .min(2, "Escribe el nombre de la sede (mínimo 2 caracteres)")
    .max(80, "El nombre de la sede admite hasta 80 caracteres"),
  costCenterCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,20}$/, "Usa de 1 a 20 letras, números o guiones, sin espacios"),
});

export type CompanyRegistrationValues = z.infer<typeof companyRegistrationSchema>;
