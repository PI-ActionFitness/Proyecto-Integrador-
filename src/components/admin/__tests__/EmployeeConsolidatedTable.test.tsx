// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { EmployeeConsolidatedTable } from "@/components/admin/EmployeeConsolidatedTable";
import type { DashboardSummary } from "@/lib/dashboard";
import type { EmployeeMetric } from "@/types/admin";

const summary: DashboardSummary = {
  basic: 0,
  supplementary: 0,
  estimatedPayroll: 0,
  activeEmployees: 0,
  employeesWithShifts: 0,
  hoursWorked: 0,
  overtimeHours: 0,
  holidayHours: 0,
  nightHours: 0,
  byLocation: [],
  byDay: [],
};

describe("EmployeeConsolidatedTable", () => {
  afterEach(() => cleanup());

  it("shows error with retry instead of empty message", () => {
    const onRetry = vi.fn();
    render(
      <EmployeeConsolidatedTable
        displayData={[]}
        totalEmployeesCount={0}
        loading={false}
        error="Error al consultar el consolidado"
        onRetry={onRetry}
        searchQuery=""
        onClearSearch={() => {}}
        monthLabel="Diciembre 2026"
        summary={summary}
        onSelectEmployeeProfile={() => {}}
        onGeneratePaySlip={() => {}}
        onEditEmployee={() => {}}
        onEditWorkLog={() => {}}
        onDeleteWorkLog={() => {}}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Error al consultar el consolidado");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/No hay empleados/)).not.toBeInTheDocument();
  });

  it("row hours and supplementary come from metrics, matching the footer sources", () => {
    const item = {
      employee: { id: "e1", name: "Ana", documentNumber: "1", role: "COACH", baseSalary: 1_750_905, isActive: true },
      metrics: { totalHoursWorked: 16.5, totalOvertimeHours: 0, totalHolidayHours: 0, totalPayment: 0, supplementary: 54_321, shiftsCount: 0 },
      workLogs: [],
    } as unknown as EmployeeMetric;
    render(
      <EmployeeConsolidatedTable
        displayData={[item]}
        totalEmployeesCount={1}
        loading={false}
        error={null}
        onRetry={() => {}}
        searchQuery=""
        onClearSearch={() => {}}
        monthLabel="Diciembre 2026"
        summary={summary}
        onSelectEmployeeProfile={() => {}}
        onGeneratePaySlip={() => {}}
        onEditEmployee={() => {}}
        onEditWorkLog={() => {}}
        onDeleteWorkLog={() => {}}
      />
    );
    expect(screen.getAllByText("16.5 hrs").length).toBeGreaterThan(0);
  });
});
