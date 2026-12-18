// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { EmployeeFortnightStatusPanel } from "@/components/EmployeeFortnightStatusPanel";
import { ToastProvider } from "@/components/ToastProvider";

const mockLocations = [
  { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
  { id: "loc-2", name: "Altos Prado", costCenterCode: "062" },
];

const mockStatusResponse = {
  success: true,
  data: {
    fortnightStart: "2026-12-01",
    fortnightEnd: "2026-12-15",
    today: "2026-12-03",
    periodCode: "2026-12-Q1",
    isPeriodClosed: false,
    periodStatus: "EN_CURSO",
    employees: [
      {
        employeeId: "emp-1",
        name: "Milton Daniel Escamilla",
        documentNumber: "1127595941",
        role: "COACH",
        baseSalary: 1750905,
        locationId: "loc-1",
        locationName: "CC Viva",
        costCenterCode: "046",
        registeredWorkdays: 2,
        registeredRestDays: 0,
        totalPastDays: 3,
        missingDays: ["2026-12-03"],
        missingCount: 1,
        status: "PENDIENTE",
        totalHours: 16,
        totalPayment: 140000,
        workLogs: [
          {
            id: "wl-1",
            employeeId: "emp-1",
            date: "2026-12-01",
            shiftType: "AM",
            startTime1: "05:00",
            endTime1: "13:00",
            startTime2: null,
            endTime2: null,
            hoursWorked: 8,
            totalPayment: 70000,
            isHoliday: false,
            isClosed: false,
            locationId: "loc-1",
            locationName: "CC Viva",
            costCenterCode: "046",
          },
          {
            id: "wl-2",
            employeeId: "emp-1",
            date: "2026-12-02",
            shiftType: "PM",
            startTime1: "13:00",
            endTime1: "21:00",
            startTime2: null,
            endTime2: null,
            hoursWorked: 8,
            totalPayment: 70000,
            isHoliday: false,
            isClosed: false,
            locationId: "loc-1",
            locationName: "CC Viva",
            costCenterCode: "046",
          },
        ],
      },
      {
        employeeId: "emp-2",
        name: "María Elena Gómez",
        documentNumber: "1140892341",
        role: "ASEADOR",
        baseSalary: 1600000,
        locationId: "loc-2",
        locationName: "Altos Prado",
        costCenterCode: "062",
        registeredWorkdays: 3,
        registeredRestDays: 0,
        totalPastDays: 3,
        missingDays: [],
        missingCount: 0,
        status: "AL_DIA",
        totalHours: 24,
        totalPayment: 190000,
        workLogs: [],
      },
    ],
  },
};

describe("EmployeeFortnightStatusPanel y EmployeeFortnightDetailModal (RTL)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/locations")) {
        return new Response(JSON.stringify(mockLocations), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/admin/employees-shift-status")) {
        return new Response(JSON.stringify(mockStatusResponse), {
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

  it("renderiza la tabla por empleado, filtra por búsqueda y abre el modal calendario con días faltantes", async () => {
    const onSelectMissingDay = vi.fn();

    render(
      <ToastProvider>
        <EmployeeFortnightStatusPanel onSelectMissingDay={onSelectMissingDay} />
      </ToastProvider>
    );

    // Espera a que carguen las filas de empleados
    await waitFor(() => {
      expect(screen.getByText("Milton Daniel Escamilla")).toBeInTheDocument();
      expect(screen.getByText("María Elena Gómez")).toBeInTheDocument();
    });

    expect(screen.getByText("Pendiente")).toBeInTheDocument();
    expect(screen.getByText("Al día")).toBeInTheDocument();

    // Seleccionar explícitamente Q1 (01-15) para que el test sea determinista cualquier día del mes
    fireEvent.click(screen.getByRole("button", { name: "Q1 (01-15)" }));
    await waitFor(() => {
      expect(screen.getByText("Milton Daniel Escamilla")).toBeInTheDocument();
    });

    // Búsqueda por cédula
    const searchInput = screen.getByLabelText("Buscar por nombre o cédula");
    fireEvent.change(searchInput, { target: { value: "1127595941" } });
    expect(screen.getByText("Milton Daniel Escamilla")).toBeInTheDocument();
    expect(screen.queryByText("María Elena Gómez")).not.toBeInTheDocument();

    // Abrir modal "Ver turnos"
    fireEvent.click(screen.getByRole("button", { name: /Ver turnos/i }));

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    // Verifica que el modal muestra día con turno (AM) y día faltante ("Falta")
    const day1 = screen.getByTestId("calendar-day-2026-12-01");
    expect(day1).toHaveTextContent("AM");

    const missingDay = screen.getByTestId("calendar-day-2026-12-03");
    expect(missingDay).toHaveTextContent("Falta");

    const futureDay = screen.getByTestId("calendar-day-2026-12-10");
    expect(futureDay).toHaveTextContent("—");

    // Clic en día faltante dispara onSelectMissingDay con (employeeId, dateIso)
    fireEvent.click(missingDay);
    expect(onSelectMissingDay).toHaveBeenCalledWith("emp-1", "2026-12-03");
  });

  it("búsqueda normalizada sin tildes: 'gomez' encuentra a 'María Elena Gómez'", async () => {
    render(
      <ToastProvider>
        <EmployeeFortnightStatusPanel onSelectMissingDay={vi.fn()} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("María Elena Gómez")).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText("Buscar por nombre o cédula");
    fireEvent.change(searchInput, { target: { value: "gomez" } });

    expect(screen.getByText("María Elena Gómez")).toBeInTheDocument();
    expect(screen.queryByText("Milton Daniel Escamilla")).not.toBeInTheDocument();
  });

  it("quincena cerrada: muestra badge 'Cerrada · N faltantes históricos' con icono de candado, banner en modal y etiqueta de total bruto", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/locations")) {
        return new Response(JSON.stringify(mockLocations), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/admin/employees-shift-status")) {
        return new Response(
          JSON.stringify({
            ...mockStatusResponse,
            data: {
              ...mockStatusResponse.data,
              isPeriodClosed: true,
              periodStatus: "CERRADA",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(
      <ToastProvider>
        <EmployeeFortnightStatusPanel onSelectMissingDay={vi.fn()} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Cerrada · 1 faltantes históricos")).toBeInTheDocument();
    });

    expect(screen.queryByText("Pendiente")).not.toBeInTheDocument();

    const verTurnosButtons = screen.getAllByRole("button", { name: /Ver turnos/i });
    fireEvent.click(verTurnosButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Quincena cerrada — Los turnos y días faltantes de este período son históricos/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Total bruto de turnos \(sin auxilio ni deducciones\):/i)
    ).toBeInTheDocument();
  });

  it("muestra empty state cuando no hay colaboradores para el filtro", async () => {
    render(
      <ToastProvider>
        <EmployeeFortnightStatusPanel onSelectMissingDay={vi.fn()} />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Milton Daniel Escamilla")).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText("Buscar por nombre o cédula");
    fireEvent.change(searchInput, { target: { value: "ZZZ_NO_EXISTE" } });

    expect(screen.getByText("No se encontraron colaboradores")).toBeInTheDocument();
  });
});
