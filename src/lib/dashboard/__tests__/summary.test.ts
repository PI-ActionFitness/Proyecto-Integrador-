import { describe, it, expect } from "vitest";
import { computePeriodSupplements, computeShiftPay, defaultBasic } from "@/lib/payroll";
import type { EmployeeMetric } from "@/types/admin";
import { summarizeDashboard } from "../summary";

const S = 1_750_905;
const A = { id: "loc-a", name: "Sede A", costCenterCode: "A" };
const B = { id: "loc-b", name: "Sede B", costCenterCode: "B" };

type Log = EmployeeMetric["workLogs"][number];

const log = (over: Partial<Log>): Log =>
  ({
    id: "l",
    employeeId: "e",
    date: "2026-12-07T00:00:00.000Z",
    shiftType: "AM",
    startTime1: "05:00",
    endTime1: "13:00",
    authorizedBy: "x",
    hoursWorked: 8,
    isHoliday: false,
    totalPayment: 0,
    createdAt: "2026-12-07T00:00:00.000Z",
    locationId: A.id,
    location: A,
    ...over,
  }) as Log;

const row = (id: string, workLogs: Log[], emp: Partial<EmployeeMetric["employee"]> = {}): EmployeeMetric => ({
  employee: {
    id,
    name: id,
    documentNumber: id,
    role: "COACH",
    baseSalary: S,
    isActive: true,
    locationId: A.id,
    location: A,
    ...emp,
  },
  metrics: { totalHoursWorked: 0, totalOvertimeHours: 0, totalHolidayHours: 0, totalPayment: 0, shiftsCount: workLogs.length },
  workLogs,
});

const long = log({ id: "long", startTime1: "06:00", endTime1: "16:00", date: "2026-12-05T00:00:00.000Z" });
const night = log({ id: "night", shiftType: "PM", startTime1: "13:00", endTime1: "21:00" });
const all = { periodKind: "QUINCENA" as const, locationId: null };

describe("summarizeDashboard", () => {
  it("counts basic only for active employees", () => {
    const rows = [row("a", [night]), row("b", [night], { isActive: false })];
    const s = summarizeDashboard(rows, all);
    expect(s.basic).toBe(defaultBasic(S, "QUINCENA"));
    expect(s.activeEmployees).toBe(1);
    expect(s.supplementary).toBe(computePeriodSupplements(S, [night]).supplementary * 2);
  });

  it("halves basic for a quincena", () => {
    expect(summarizeDashboard([row("a", [])], all).basic).toBe(defaultBasic(S, "QUINCENA"));
    expect(summarizeDashboard([row("a", [])], { ...all, periodKind: "MES" }).basic).toBe(defaultBasic(S, "MES"));
  });

  it("location filter: basic by contract site, supplementary by shift site", () => {
    const visitor = row("v", [night], { locationId: B.id, location: B });
    const s = summarizeDashboard([row("a", []), visitor], { ...all, locationId: A.id });
    expect(s.basic).toBe(defaultBasic(S, "QUINCENA"));
    expect(s.activeEmployees).toBe(1);
    expect(s.supplementary).toBe(computePeriodSupplements(S, [night]).supplementary);
  });

  it("supplementary matches computePeriodSupplements per employee", () => {
    const logs = [long, night];
    const s = summarizeDashboard([row("a", logs), row("b", [night])], all);
    const expected = computePeriodSupplements(S, logs).supplementary + computePeriodSupplements(S, [night]).supplementary;
    expect(s.supplementary).toBe(expected);
  });

  it("estimatedPayroll = basic + supplementary", () => {
    const s = summarizeDashboard([row("a", [long, night])], all);
    expect(s.estimatedPayroll).toBe(s.basic + s.supplementary);
  });

  it("employeesWithShifts ignores DESCANSO and empty rows", () => {
    const rest = log({ shiftType: "DESCANSO" as never, startTime1: "", endTime1: "" });
    const s = summarizeDashboard([row("a", [night]), row("b", [rest]), row("c", [])], all);
    expect(s.employeesWithShifts).toBe(1);
    expect(s.byDay).toHaveLength(1);
  });

  it("overtime from the engine", () => {
    const s = summarizeDashboard([row("a", [long])], all);
    const ot = computeShiftPay(S, long).overtimeHours;
    expect(ot).toBeGreaterThan(0);
    expect(s.overtimeHours).toBe(Math.round(ot * 100) / 100);
  });

  it("groups shifts without site as \"Sin sede\"", () => {
    const orphan = log({ locationId: null, location: null });
    const s = summarizeDashboard([row("a", [orphan, night])], all);
    expect(s.byLocation).toContainEqual(expect.objectContaining({ locationId: null, name: "Sin sede" }));
    expect(s.byLocation).toHaveLength(2);
  });

  it("byDay sorted by day with \"Día 05\" labels", () => {
    const s = summarizeDashboard([row("a", [night, long])], all);
    expect(s.byDay.map((d) => d.day)).toEqual([5, 7]);
    expect(s.byDay[0].label).toBe("Día 05");
  });

  it("empty input yields zeros and empty series", () => {
    const s = summarizeDashboard([], all);
    expect(s).toMatchObject({ basic: 0, supplementary: 0, estimatedPayroll: 0, hoursWorked: 0 });
    expect(s.byLocation).toEqual([]);
    expect(s.byDay).toEqual([]);
  });

  it("ignores shifts from other sites when a site filter is set", () => {
    const visitor = log({ id: "v", locationId: B.id, location: B, startTime1: "06:00", endTime1: "16:00", date: "2026-12-05T00:00:00.000Z" });
    const own = night;
    const filtered = summarizeDashboard([row("a", [own, visitor])], { periodKind: "QUINCENA", locationId: A.id });
    const expected = summarizeDashboard([row("a", [own])], { periodKind: "QUINCENA", locationId: A.id });
    expect(filtered).toEqual(expected);
    expect(filtered.byLocation.map((p) => p.locationId)).toEqual([A.id]);
  });
});
