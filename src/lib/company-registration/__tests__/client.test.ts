import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerCompany } from "@/lib/company-registration";
import { validRegistration as valid } from "./fixtures";

const API = "http://localhost:3001/";
const CONNECTION_ERROR =
  "No pudimos confirmar el registro con el servidor. Tus datos siguen aquí: intenta de nuevo en unos minutos. Si entonces dice que el NIT ya existe, es posible que el registro sí se haya completado.";
const fetchMock = vi.fn<typeof fetch>();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const created = () => json(201, { success: true, data: { company: { name: "Gimnasio Ejemplo S.A.S." } }, error: null });

describe("registerCompany", () => {
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("envía el contrato del backend sin opcionales vacíos", async () => {
    fetchMock.mockResolvedValue(created());
    const result = await registerCompany(API, { ...valid, city: "", phone: "" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3001/api/v1/companies/register");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      company: { name: valid.companyName, nit: valid.nit },
      admin: { email: valid.email, password: valid.password },
      location: { name: valid.locationName, costCenterCode: valid.costCenterCode },
    });
    expect(result).toEqual({ ok: true, companyName: "Gimnasio Ejemplo S.A.S." });
  });

  it("incluye ciudad y teléfono cuando se escriben", async () => {
    fetchMock.mockResolvedValue(created());
    await registerCompany(API, valid);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.company).toMatchObject({ city: "Barranquilla", phone: "+573001234567" });
  });

  it("devuelve el mensaje del backend en un conflicto", async () => {
    fetchMock.mockResolvedValue(json(409, { success: false, data: null, error: "El NIT ya está registrado" }));
    expect(await registerCompany(API, valid)).toEqual({ ok: false, message: "El NIT ya está registrado" });
  });

  it("explica un fallo de red", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await registerCompany(API, valid)).toEqual({ ok: false, message: CONNECTION_ERROR });
  });

  it("deja de esperar a un servidor que no responde", async () => {
    vi.useFakeTimers();
    // AbortSignal.timeout no usa los temporizadores simulados: se sustituye por uno que sí.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), ms);
      return controller.signal;
    });
    fetchMock.mockImplementation(
      (_url, init) => new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("abort")))),
    );
    const result = registerCompany(API, valid);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await result).toEqual({ ok: false, message: CONNECTION_ERROR });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("explica una respuesta que no es JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(await registerCompany(API, valid)).toEqual({ ok: false, message: CONNECTION_ERROR });
  });
});
