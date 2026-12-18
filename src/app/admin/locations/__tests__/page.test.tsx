// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import AdminLocationsPage from "../page";
import { ToastProvider } from "@/components/ToastProvider";

const { useSessionMock, useRouterMock } = vi.hoisted(() => ({
  useSessionMock: vi.fn(),
  useRouterMock: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: useSessionMock,
}));

vi.mock("next/navigation", () => ({
  useRouter: useRouterMock,
}));

const sampleLocations = [
  {
    id: "loc-1",
    companyId: "comp-1",
    name: "CC Viva",
    costCenterCode: "046",
    isActive: true,
    activeEmployeesCount: 4,
    currentPeriodWorkLogsCount: 18,
  },
  {
    id: "loc-2",
    companyId: "comp-1",
    name: "Sede Cerrada",
    costCenterCode: "090",
    isActive: false,
    activeEmployeesCount: 0,
    currentPeriodWorkLogsCount: 0,
  },
];

describe("AdminLocationsPage (/admin/locations) — RTL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRouterMock.mockReturnValue({ push: vi.fn(), replace: vi.fn() });
    useSessionMock.mockReturnValue({
      status: "authenticated",
      data: {
        user: {
          id: "u-admin",
          name: "Gerente General",
          role: "ADMIN",
          companyId: "comp-1",
        },
      },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renderiza la tabla de sedes, abre modal Nueva Sede y confirma eliminación con manejo de 409", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.includes("/api/locations/loc-1") && method === "DELETE") {
        return new Response(
          JSON.stringify({
            success: false,
            error: "No se puede eliminar una sede con empleados o turnos. Desactívala en su lugar.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/api/locations") && method === "POST") {
        return new Response(
          JSON.stringify({
            success: true,
            data: { id: "loc-3", name: "Sede Norte", costCenterCode: "081", isActive: true },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify(sampleLocations), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CC Viva").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Sede Cerrada").length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getAllByText("Activa").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Inactiva").length).toBeGreaterThanOrEqual(1);

    // 1. Abrir modal "Nueva Sede" y crear -> verificar mensaje de éxito
    fireEvent.click(screen.getByRole("button", { name: /Nueva Sede/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Nombre de la sede/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Nombre de la sede/i), {
      target: { value: "Sede Norte" },
    });
    fireEvent.change(screen.getByLabelText(/Centro de costos/i), {
      target: { value: "081" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Crear Sede/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/locations",
        expect.objectContaining({ method: "POST" })
      );
      expect(
        screen.getAllByText('¡Sede "Sede Norte" creada exitosamente!').length
      ).toBeGreaterThanOrEqual(1);
    });

    // 2. Confirmación de eliminar sede con empleados (409) -> toast explicativo
    fireEvent.click(screen.getAllByLabelText("Eliminar CC Viva")[0]);
    await waitFor(() => {
      expect(screen.getByText("Confirmar eliminación de sede")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Sí, eliminar/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "No se puede eliminar una sede con empleados o turnos. Desactívala en su lugar."
        )
      ).toBeInTheDocument();
    });
  });

  it("muestra empty state cuando la empresa no tiene sedes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No tienes sedes registradas todavía")).toBeInTheDocument();
    });
  });

  it("si GET /api/locations falla (500), llama fetch una sola vez, muestra estado de error con Reintentar y NO muestra empty state", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: false, error: "Error al consultar las sedes" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("No se pudieron cargar las sedes")).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: /Reintentar/i })).toBeInTheDocument();
    expect(screen.queryByText("No tienes sedes registradas todavía")).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("flujo de edición exitosa desde EditLocationModal muestra toast/banner de éxito y soporta vista móvil 375px", async () => {
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 375 });
    window.dispatchEvent(new Event("resize"));

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.includes("/api/locations/loc-1") && method === "PATCH") {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: "loc-1",
              name: "CC Viva Renovada",
              costCenterCode: "048",
              isActive: true,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify(sampleLocations), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CC Viva").length).toBeGreaterThanOrEqual(1);
    });

    // Abrir modal de edición
    fireEvent.click(screen.getAllByLabelText("Editar CC Viva")[0]);
    await waitFor(() => {
      expect(screen.getByText("Editar sede")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Nombre de la sede/i), {
      target: { value: "CC Viva Renovada" },
    });
    fireEvent.change(screen.getByLabelText(/Centro de costos/i), {
      target: { value: "048" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/locations/loc-1",
        expect.objectContaining({ method: "PATCH" })
      );
      expect(
        screen.getAllByText('¡Sede "CC Viva Renovada" actualizada correctamente!').length
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it("409 en NewLocationModal muestra botón 'Ir a editar la sede existente' y abre EditLocationModal precargado", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method || "GET";

      if (url.includes("/api/locations") && method === "POST") {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Ya existe una sede con el nombre "sede riwi" (CC 28) en tu empresa.',
            existing: {
              id: "loc-riwi",
              companyId: "comp-1",
              name: "sede riwi",
              costCenterCode: "28",
              isActive: true,
            },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify(sampleLocations), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText("CC Viva").length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole("button", { name: /Nueva Sede/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Nombre de la sede/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Nombre de la sede/i), {
      target: { value: "sede riwi" },
    });
    fireEvent.change(screen.getByLabelText(/Centro de costos/i), {
      target: { value: "085" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Crear Sede/i }));

    const editExistingBtn = await screen.findByRole("button", {
      name: /Ir a editar la sede existente/i,
    });
    fireEvent.click(editExistingBtn);

    await waitFor(() => {
      expect(screen.getByText("Editar sede")).toBeInTheDocument();
      expect(screen.getByDisplayValue("sede riwi")).toBeInTheDocument();
      expect(screen.getByDisplayValue("28")).toBeInTheDocument();
    });
  });

  it("SUPER_ADMIN en /admin/locations es redirigido con AccessDenied", async () => {
    const pushMock = vi.fn();
    useRouterMock.mockReturnValue({ push: pushMock, replace: vi.fn() });
    useSessionMock.mockReturnValue({
      status: "authenticated",
      data: {
        user: {
          id: "u-super",
          name: "Super Admin",
          role: "SUPER_ADMIN",
          companyId: "comp-1",
        },
      },
    });

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(
        "/login?callbackUrl=/admin/locations&error=AccessDenied"
      );
    });
  });

  it("tras eliminar una sede, el foco va a 'Nueva sede' porque el botón de la fila ya no existe", async () => {
    let deleted = false;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/locations/loc-2") && init?.method === "DELETE") {
        deleted = true;
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      const rows = deleted ? sampleLocations.filter((l) => l.id !== "loc-2") : sampleLocations;
      return new Response(JSON.stringify(rows), { status: 200 });
    });

    render(
      <ToastProvider>
        <AdminLocationsPage />
      </ToastProvider>
    );

    const trigger = (await screen.findAllByLabelText("Eliminar Sede Cerrada"))[0];
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("button", { name: /Sí, eliminar/i }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.queryAllByLabelText("Eliminar Sede Cerrada")).toHaveLength(0);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Nueva sede" }));
  });
});
