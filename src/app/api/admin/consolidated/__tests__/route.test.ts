import { describe, it, expect, vi, beforeEach } from "vitest";
import { computeShiftPay } from "@/lib/payroll";
import { GET } from "../route";

const { getServerSessionMock, employeeFindManyMock, locationFindFirstMock } = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
  employeeFindManyMock: vi.fn(),
  locationFindFirstMock: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession: getServerSessionMock }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: { findMany: employeeFindManyMock },
    location: { findFirst: locationFindFirstMock },
  },
}));

const BASE_SALARY = 2_000_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function makeLog(date: string, isHoliday = false) {
  return {
    id: `wl-${date}`,
    employeeId: "emp-1",
    date: new Date(`${date}T00:00:00.000Z`),
    shiftType: "AM",
    startTime1: "06:00",
    endTime1: "16:00",
    startTime2: null,
    endTime2: null,
    hoursWorked: 10,
    totalPayment: 100000,
    isHoliday,
    isExtraDay: false,
    locationId: "loc-1",
    location: null,
  };
}

function makeEmployee(workLogs: ReturnType<typeof makeLog>[]) {
  return {
    id: "emp-1",
    name: "Ana",
    documentNumber: "1",
    role: "COACH",
    baseSalary: BASE_SALARY,
    isActive: true,
    locationId: "loc-1",
    location: null,
    user: null,
    workLogs,
  };
}

function request(query = "year=2026&month=12") {
  return new Request(`http://localhost/api/admin/consolidated?${query}`);
}

describe("GET /api/admin/consolidated", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerSessionMock.mockResolvedValue({ user: { id: "u1", role: "ADMIN" } });
    employeeFindManyMock.mockResolvedValue([]);
  });

  it("rejects non-admin with 403", async () => {
    getServerSessionMock.mockResolvedValue({ user: { id: "u2", role: "COACH" } });
    const res = await GET(request());
    expect(res.status).toBe(403);
    expect(employeeFindManyMock).not.toHaveBeenCalled();
  });

  it("returns 400 for month=13", async () => {
    const res = await GET(request("year=2026&month=13"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Mes inválido");
  });

  it("returns 400 for year=abc", async () => {
    const res = await GET(request("year=abc&month=12"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Año inválido");
  });

  it("returns 400 for month=abc", async () => {
    const res = await GET(request("year=2026&month=abc"));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Mes inválido");
  });

  it("returns 400 for an invalid period", async () => {
    const res = await GET(request("year=2026&month=12&period=Q3"));
    expect(res.status).toBe(400);
  });

  it("applies defaults when params are absent", async () => {
    const res = await GET(request(""));
    const body = await res.json();
    const now = new Date();
    expect(res.status).toBe(200);
    expect(body.year).toBe(now.getFullYear());
    expect(body.month).toBe(now.getMonth() + 1);
    expect(body.period).toBe("ALL");
  });

  it("computes overtime hours with the payroll engine", async () => {
    const log = makeLog("2026-12-16");
    employeeFindManyMock.mockResolvedValue([makeEmployee([log])]);
    const expected = computeShiftPay(BASE_SALARY, log);

    const body = await (await GET(request())).json();
    const m = body.consolidated[0].metrics;

    expect(expected.overtimeHours).toBeGreaterThan(0);
    expect(m.totalOvertimeHours).toBe(round2(expected.overtimeHours));
    expect(m.totalNightHours).toBe(round2(expected.nightHours));
    expect(m.supplementary).toBe(Math.round(expected.supplementary));
    expect(m.shiftsCount).toBe(1);
    expect(body.consolidated[0].workLogs[0].supplementaryPayment).toBe(
      Math.round(expected.supplementary)
    );
  });

  it("holiday hours exclude holiday overtime", async () => {
    const log = makeLog("2026-12-20", true);
    employeeFindManyMock.mockResolvedValue([makeEmployee([log])]);
    const expected = computeShiftPay(BASE_SALARY, log);

    const body = await (await GET(request())).json();
    const m = body.consolidated[0].metrics;

    expect(expected.holidayHours).toBeGreaterThan(0);
    expect(m.totalHolidayHours).toBe(round2(expected.holidayHours));
    expect(m.totalHolidayHours + m.totalOvertimeHours).toBeLessThanOrEqual(
      m.totalHoursWorked + 0.01
    );
  });
});
