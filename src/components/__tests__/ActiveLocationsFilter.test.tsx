// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { WorkLogForm } from "@/components/worklog";
import { NewEmployeeModal } from "@/components/NewEmployeeModal";
import { EditEmployeeModal } from "@/components/EditEmployeeModal";
import { EmployeeFortnightStatusPanel } from "@/components/EmployeeFortnightStatusPanel";
import { ToastProvider } from "@/components/ToastProvider";

const { useSessionMock } = vi.hoisted(() => ({
  useSessionMock: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: useSessionMock,
}));

const mixedLocations = [
  { id: "loc-active", name: "CC Viva", costCenterCode: "046", isActive: true },
  { id: "loc-inactive", name: "Sede Desactivada", costCenterCode: "099", isActive: false },
];

describe("Filtro de sedes activas en selects (WorkLogForm, EmployeeModals, StatusPanel)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSessionMock.mockReturnValue({
      status: "authenticated",
      data: {
        user: { id: "u-admin", role: "ADMIN", companyId: "default" },
      },
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/locations")) {
        return new Response(JSON.stringify(mixedLocations), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/admin/employees-shift-status")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              fortnightStart: "2026-12-01",
              fortnightEnd: "2026-12-15",
              today: "2026-12-15",
              periodCode: "2026-12-Q1",
              isPeriodClosed: false,
              periodStatus: "EN_CURSO",
              employees: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("NewEmployeeModal y EditEmployeeModal excluyen sedes inactivas del select", async () => {
    render(
      <ToastProvider>
        <NewEmployeeModal isOpen={true} onClose={vi.fn()} onEmployeeCreated={vi.fn()} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/CC Viva — CC 046/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Sede Desactivada/i)).not.toBeInTheDocument();

    cleanup();

    render(
      <ToastProvider>
        <EditEmployeeModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          employee={{
            id: "emp-1",
            name: "Juan Coach",
            documentNumber: "123456",
            role: "COACH",
            baseSalary: 1750905,
            locationId: "loc-active",
          }}
          locations={mixedLocations}
        />
      </ToastProvider>
    );

    expect(screen.getByText(/CC Viva — Centro de Costos: 046/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sede Desactivada/i)).not.toBeInTheDocument();
  });

  it("WorkLogForm excluye sedes inactivas y bloquea el registro con aviso si el empleado tiene sede inactiva", async () => {
    render(
      <ToastProvider>
        <WorkLogForm
          employees={[
            {
              id: "emp-inactive-loc",
              name: "Pedro Sede Cerrada",
              documentNumber: "998877",
              role: "COACH",
              baseSalary: 1750905,
              locationId: "loc-inactive",
              createdAt: "2026-10-01T00:00:00.000Z",
            },
          ]}
          onLogCreated={vi.fn()}
        />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Sede inactiva:/i)).toBeInTheDocument();
    });

    expect(screen.queryByText(/Sede Desactivada/i)).not.toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: /Sede inactiva — requiere reasignación/i });
    expect(submitBtn).toBeDisabled();
  });

  it("EmployeeFortnightStatusPanel muestra solo sedes activas en el filtro de sede", async () => {
    render(
      <ToastProvider>
        <EmployeeFortnightStatusPanel onSelectMissingDay={vi.fn()} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "CC Viva" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("option", { name: /Sede Desactivada/i })).not.toBeInTheDocument();
  });

  it("ciclo crear -> desactivar: tras desactivar una sede recién creada, WorkLogForm, NewEmployeeModal y EditEmployeeModal la excluyen automáticamente", async () => {
    let dynamicLocations = [
      { id: "loc-active", name: "CC Viva", costCenterCode: "046", isActive: true },
      { id: "loc-temp", name: "Sede Temporal", costCenterCode: "085", isActive: true },
    ];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/locations")) {
        const result = url.includes("activeOnly=true")
          ? dynamicLocations.filter((l) => l.isActive)
          : dynamicLocations;
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const emp = {
      id: "emp-1",
      name: "Juan Coach",
      documentNumber: "123456",
      role: "COACH" as const,
      baseSalary: 1750905,
      locationId: "loc-active",
      createdAt: "2026-10-01T00:00:00.000Z",
    };

    // Fase 1: recién creada (activa) -> aparece en WorkLogForm
    render(
      <ToastProvider>
        <WorkLogForm employees={[emp]} onLogCreated={vi.fn()} />
      </ToastProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/Sede Temporal — Centro de Costos: 085/i)).toBeInTheDocument();
    });
    cleanup();

    // Fase 2: desactivada (isActive: false) -> desaparece de WorkLogForm, NewEmployeeModal y EditEmployeeModal
    dynamicLocations = dynamicLocations.map((l) =>
      l.id === "loc-temp" ? { ...l, isActive: false } : l
    );

    render(
      <ToastProvider>
        <WorkLogForm employees={[emp]} onLogCreated={vi.fn()} />
      </ToastProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/CC Viva — Centro de Costos: 046/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Sede Temporal/i)).not.toBeInTheDocument();
    cleanup();

    render(
      <ToastProvider>
        <NewEmployeeModal isOpen={true} onClose={vi.fn()} onEmployeeCreated={vi.fn()} />
      </ToastProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/CC Viva — CC 046/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Sede Temporal/i)).not.toBeInTheDocument();
    cleanup();

    render(
      <ToastProvider>
        <EditEmployeeModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          employee={emp}
          locations={dynamicLocations}
        />
      </ToastProvider>
    );
    expect(screen.getByText(/CC Viva — Centro de Costos: 046/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sede Temporal/i)).not.toBeInTheDocument();
  });
});
