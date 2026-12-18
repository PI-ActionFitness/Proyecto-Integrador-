// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { EmployeeFortnightView } from "@/components/EmployeeFortnightView";
import { EmployeeShiftHistoryModal } from "@/components/EmployeeShiftHistoryModal";
import DashboardPage from "@/app/dashboard/page";
import { ToastProvider } from "@/components/ToastProvider";
import { Employee, WorkLog } from "@/types/payroll";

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

const sampleEmployee: Employee = {
  id: "emp-1",
  name: "Juan Coach",
  documentNumber: "1127595941",
  role: "COACH",
  baseSalary: 1750905,
  locationId: "loc-1",
  location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
  createdAt: "2026-10-01T12:00:00.000Z",
};

const sampleLogs: WorkLog[] = [
  {
    id: "wl-1",
    employeeId: "emp-1",
    employee: sampleEmployee,
    locationId: "loc-1",
    location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
    date: "2026-12-01T00:00:00.000Z",
    shiftType: "AM",
    startTime1: "05:00",
    endTime1: "13:00",
    startTime2: null,
    endTime2: null,
    authorizedBy: "Gerencia",
    hoursWorked: 8,
    isHoliday: false,
    isClosed: false,
    totalPayment: 70000,
    createdAt: "2026-12-01T14:00:00.000Z",
  },
  {
    id: "wl-2",
    employeeId: "emp-1",
    employee: sampleEmployee,
    locationId: "loc-1",
    location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
    date: "2026-12-02T00:00:00.000Z",
    shiftType: "DESCANSO",
    startTime1: "00:00",
    endTime1: "00:00",
    startTime2: null,
    endTime2: null,
    authorizedBy: "Gerencia",
    hoursWorked: 0,
    isHoliday: true, // Incluso si cayó domingo/festivo, no debe mostrar "SÍ (1.90x)"
    isClosed: false,
    totalPayment: 0,
    createdAt: "2026-12-02T14:00:00.000Z",
  },
  {
    id: "wl-old",
    employeeId: "emp-1",
    employee: sampleEmployee,
    locationId: "loc-1",
    location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
    date: "2026-10-05T00:00:00.000Z", // Mes anterior -> NO debe sumarse en Diciembre Q1
    shiftType: "PM",
    startTime1: "13:00",
    endTime1: "21:00",
    startTime2: null,
    endTime2: null,
    authorizedBy: "Gerencia",
    hoursWorked: 8,
    isHoliday: false,
    isClosed: true,
    totalPayment: 99000,
    createdAt: "2026-10-05T14:00:00.000Z",
  },
];

describe("Employee Dashboard UX (RTL)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRouterMock.mockReturnValue({ replace: vi.fn(), push: vi.fn() });
    useSessionMock.mockReturnValue({
      status: "authenticated",
      data: {
        user: {
          id: "u-emp-1",
          name: "Juan Coach",
          email: "coach.juan@actionfitness.com",
          role: "EMPLOYEE",
          employeeId: "emp-1",
        },
      },
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/locations")) {
        return new Response(
          JSON.stringify([{ id: "loc-1", name: "CC Viva", costCenterCode: "046" }]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/employees")) {
        return new Response(JSON.stringify([sampleEmployee]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/work-logs")) {
        return new Response(JSON.stringify(sampleLogs), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("EmployeeFortnightView: muestra Mi Quincena con turno, día faltante clicable, futuro y tabla limpia sin SÍ (1.90x) en DESCANSO", () => {
    const onSelectMissingDay = vi.fn();
    const onOpenFullHistory = vi.fn();

    render(
      <ToastProvider>
        <EmployeeFortnightView
          year={2026}
          month={12}
          period="Q1"
          periodLabel="Diciembre 2026 · Q1"
          periodLogs={sampleLogs.slice(0, 2)}
          employee={sampleEmployee}
          todayIso="2026-12-03"
          employeeCreatedAtIso="2026-10-01"
          onSelectMissingDay={onSelectMissingDay}
          onOpenFullHistory={onOpenFullHistory}
          onLogChanged={vi.fn()}
        />
      </ToastProvider>
    );

    expect(screen.getByText("Mi Quincena")).toBeInTheDocument();
    expect(screen.getByTestId("employee-day-2026-12-01")).toHaveTextContent("AM");
    expect(screen.getByTestId("employee-day-2026-12-02")).toHaveTextContent("DESCANSO");
    expect(screen.getByTestId("employee-day-2026-12-03")).toHaveTextContent("Falta");
    expect(screen.getByTestId("employee-day-2026-12-10")).toHaveTextContent("—");

    // En tabla "Últimos Turnos": DESCANSO no muestra "SÍ (1.90x)", muestra "N/A"
    expect(screen.queryByText("SÍ (1.90x)")).not.toBeInTheDocument();
    expect(screen.getByText("N/A")).toBeInTheDocument();

    // Clic en día faltante precarga fecha
    fireEvent.click(screen.getByTestId("employee-day-2026-12-03"));
    expect(onSelectMissingDay).toHaveBeenCalledWith("2026-12-03");

    // Clic en "Ver historial completo"
    fireEvent.click(screen.getByRole("button", { name: /Ver historial completo/i }));
    expect(onOpenFullHistory).toHaveBeenCalledTimes(1);
  });

  it("EmployeeShiftHistoryModal: filtra por tipo de turno y genera link de Excel filtrado por período", () => {
    render(
      <ToastProvider>
        <EmployeeShiftHistoryModal
          isOpen={true}
          onClose={vi.fn()}
          logs={sampleLogs}
          initialYear={2026}
          initialMonth={12}
          initialPeriod="Q1"
          onLogChanged={vi.fn()}
        />
      </ToastProvider>
    );

    expect(screen.getByText("Historial Completo de Turnos")).toBeInTheDocument();
    const excelLink = screen.getByRole("link", { name: /Descargar Excel/i });
    expect(excelLink).toHaveAttribute(
      "href",
      "/api/export?month=12&year=2026&period=Q1"
    );

    // Filtrar solo DESCANSO
    const typeSelect = screen.getByLabelText("Tipo de turno historial");
    fireEvent.change(typeSelect, { target: { value: "DESCANSO" } });
    expect(screen.getByText(/1 registro\(s\)/i)).toBeInTheDocument();
  });

  it("Dashboard EMPLOYEE: calcula KPIs por período seleccionado, muestra Días Faltantes y abre el modal de historial", async () => {
    render(
      <ToastProvider>
        <DashboardPage />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Horas del Período")).toBeInTheDocument();
      expect(screen.getByText("Días Faltantes")).toBeInTheDocument();
    });

    // Cambiamos explícitamente a Q1 de Diciembre 2026
    fireEvent.change(screen.getByLabelText("Seleccionar mes"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Q1 (01-15)" }));

    await waitFor(() => {
      // En Diciembre 2026 Q1 solo hay 8 hrs y $70.000 (NO incluye los $99.000 de Octubre)
      expect(screen.getAllByText(/Diciembre 2026 · Q1/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("$70.000").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("$99.000")).not.toBeInTheDocument();
    });

    // Abrir modal de historial completo
    fireEvent.click(screen.getByRole("button", { name: /Ver historial completo/i }));
    await waitFor(() => {
      expect(screen.getByText("Historial Completo de Turnos")).toBeInTheDocument();
    });
  });
});
