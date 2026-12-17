// Tests de caracterización: fijan el HTML actual para que la división de componentes no cambie nada.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PaySlipModal } from "@/components/payslip";
import { QuincenalPayrollView } from "@/components/payroll";
import { WorkLogForm } from "@/components/worklog";
import type { Employee } from "@/types/payroll";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { role: "ADMIN", name: "Gerente" } }, status: "authenticated" }),
}));

const FIXED_NOW = new Date("2026-12-17T15:00:00.000Z");

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(FIXED_NOW);
});

afterAll(() => {
  vi.useRealTimers();
});

const coach: {
  id: string;
  name: string;
  documentNumber: string;
  role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
  baseSalary: number;
  location: { name: string; costCenterCode: string };
} = {
  id: "emp-coach",
  name: "Coach Ejemplo",
  documentNumber: "1000000001",
  role: "COACH",
  baseSalary: 1_750_905,
  location: { name: "CC Viva", costCenterCode: "046" },
};

const workLogs = [
  { id: "w1", date: "2026-12-01T00:00:00.000Z", shiftType: "AM", startTime1: "05:00", endTime1: "13:00", startTime2: null, endTime2: null, hoursWorked: 8, totalPayment: 66_701, isHoliday: false, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w2", date: "2026-12-02T00:00:00.000Z", shiftType: "PM", startTime1: "13:00", endTime1: "21:00", startTime2: null, endTime2: null, hoursWorked: 8, totalPayment: 72_537, isHoliday: false, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w3", date: "2026-12-03T00:00:00.000Z", shiftType: "PARTIDO", startTime1: "05:20", endTime1: "09:35", startTime2: "17:10", endTime2: "20:20", hoursWorked: 7.42, totalPayment: 63_725, isHoliday: false, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w4", date: "2026-12-08T00:00:00.000Z", shiftType: "AM", startTime1: "05:00", endTime1: "13:00", startTime2: null, endTime2: null, hoursWorked: 8, totalPayment: 126_732, isHoliday: true, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w5", date: "2026-12-10T00:00:00.000Z", shiftType: "PM", startTime1: "13:00", endTime1: "22:00", startTime2: null, endTime2: null, hoursWorked: 9, totalPayment: 86_293, isHoliday: false, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w6", date: "2026-12-16T00:00:00.000Z", shiftType: "INTERMEDIO", startTime1: "10:00", endTime1: "18:00", startTime2: null, endTime2: null, hoursWorked: 8, totalPayment: 66_701, isHoliday: false, location: { name: "CC Viva", costCenterCode: "046" } },
  { id: "w7", date: "2026-12-20T00:00:00.000Z", shiftType: "AM", startTime1: "05:00", endTime1: "13:00", startTime2: null, endTime2: null, hoursWorked: 8, totalPayment: 126_732, isHoliday: true, location: { name: "CC Viva", costCenterCode: "046" } },
];

const asesor: typeof coach = { ...coach, id: "emp-asesor", name: "Asesora Ejemplo", documentNumber: "1000000002", role: "ASESOR", baseSalary: 3_800_000 };

describe("PaySlipModal (caracterización)", () => {
  it.each([
    ["coach con recargos y festivos", coach, workLogs],
    ["salario sobre el tope de auxilio de transporte", asesor, workLogs.slice(0, 3)],
    ["sin turnos en el periodo", coach, []],
  ])("renderiza igual: %s", (_label, employee, logs) => {
    const html = renderToStaticMarkup(
      <PaySlipModal
        isOpen
        onClose={() => {}}
        employee={employee}
        workLogs={logs}
        selectedMonth={12}
        selectedYear={2026}
      />,
    );
    expect(html).toMatchSnapshot();
  });

  it("no renderiza nada cerrado", () => {
    const html = renderToStaticMarkup(
      <PaySlipModal isOpen={false} onClose={() => {}} employee={coach} workLogs={workLogs} selectedMonth={12} selectedYear={2026} />,
    );
    expect(html).toBe("");
  });
});

describe("QuincenalPayrollView (caracterización)", () => {
  it("renderiza igual el estado inicial", () => {
    const html = renderToStaticMarkup(
      <QuincenalPayrollView initialEmployees={[coach, asesor]} initialMonth={12} initialYear={2026} />,
    );
    expect(html).toMatchSnapshot();
  });
});

describe("WorkLogForm (caracterización)", () => {
  const employees = [coach, asesor] as unknown as Employee[];

  it("renderiza igual el formulario inicial", () => {
    const html = renderToStaticMarkup(<WorkLogForm employees={employees} onLogCreated={() => {}} />);
    expect(html).toMatchSnapshot();
  });

  it("renderiza igual sin colaboradores", () => {
    const html = renderToStaticMarkup(<WorkLogForm employees={[]} onLogCreated={() => {}} />);
    expect(html).toMatchSnapshot();
  });
});
