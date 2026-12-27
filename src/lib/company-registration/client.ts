import { z } from "zod";
import type { CompanyRegistrationValues } from "./schema";

export type RegistrationResult = { ok: true; companyName: string } | { ok: false; message: string };

const CONNECTION_ERROR =
  "No pudimos confirmar el registro con el servidor. Tus datos siguen aquí: intenta de nuevo en unos minutos. Si entonces dice que el NIT ya existe, es posible que el registro sí se haya completado.";

const TIMEOUT_MS = 20_000;

const successSchema = z.object({
  success: z.literal(true),
  data: z.object({ company: z.object({ name: z.string() }) }),
});
const failureSchema = z.object({ success: z.literal(false), error: z.string().min(1) });

function toRequestBody(values: CompanyRegistrationValues) {
  const phone = values.phone.replace(/\s/g, "");
  return {
    company: {
      name: values.companyName,
      nit: values.nit,
      ...(values.city ? { city: values.city } : {}),
      ...(phone ? { phone } : {}),
    },
    admin: { email: values.email, password: values.password },
    location: { name: values.locationName, costCenterCode: values.costCenterCode },
  };
}

// Va directo del navegador al backend: un intermediario haría que todos compartieran el límite por IP.
export async function registerCompany(
  apiUrl: string,
  values: CompanyRegistrationValues,
): Promise<RegistrationResult> {
  try {
    const response = await fetch(`${apiUrl.replace(/\/+$/, "")}/api/v1/companies/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toRequestBody(values)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    const success = successSchema.safeParse(body);
    if (response.ok && success.success) return { ok: true, companyName: success.data.data.company.name };
    const failure = failureSchema.safeParse(body);
    return { ok: false, message: failure.success ? failure.data.error : CONNECTION_ERROR };
  } catch {
    return { ok: false, message: CONNECTION_ERROR };
  }
}
