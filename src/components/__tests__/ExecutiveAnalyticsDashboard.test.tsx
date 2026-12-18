// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ExecutiveAnalyticsDashboard } from "@/components/ExecutiveAnalyticsDashboard";
import type { DashboardSummary } from "@/lib/dashboard";

const emptySummary: DashboardSummary = {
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

describe("ExecutiveAnalyticsDashboard", () => {
  afterEach(() => cleanup());

  it("shows empty message when there are no shifts", () => {
    render(<ExecutiveAnalyticsDashboard summary={emptySummary} monthLabel="Diciembre 2026" showOnlyCharts />);
    expect(screen.getByText("No hay turnos en este periodo")).toBeInTheDocument();
    expect(screen.queryByText(/Plaza Campestre/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sede Viva/)).not.toBeInTheDocument();
  });
});
