import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  computeEmployeeFortnightMetrics,
  getFortnightBounds,
  toColombiaIsoDate,
  EmployeeFortnightWorkLog,
} from "@/lib/fortnight-status";
import { GET } from "../route";

const { getServerSessionMock, employeeFindManyMock, payrollPeriodFindUniqueMock } =
  vi.hoisted(() => ({
    getServerSessionMock: vi.fn(),
    employeeFindManyMock: vi.fn(),
    payrollPeriodFindUniqueMock: vi.fn(),
  }));

vi.mock("next-auth/next", () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findMany: employeeFindManyMock,
    },
    payrollPeriod: {
      findUnique: payrollPeriodFindUniqueMock,
    },
  },
}));

function makeLog(
  date: string,
  shiftType: EmployeeFortnightWorkLog["shiftType"] = "AM"
): EmployeeFortnightWorkLog {
  return {
    id: `wl-${date}`,
    employeeId: "emp-1",
    date,
    shiftType,
    startTime1: shiftType === "DESCANSO" ? "00:00" : "05:00",
    endTime1: shiftType === "DESCANSO" ? "00:00" : "13:00",
    startTime2: null,
    endTime2: null,
    hoursWorked: shiftType === "DESCANSO" ? 0 : 8,
    totalPayment: shiftType === "DESCANSO" ? 0 : 70000,
    isHoliday: false,
    isClosed: false,
    locationId: "loc-1",
    locationName: "CC Viva",
    costCenterCode: "046",
  };
}

describe("Cálculo de estado quincenal (missingDays y status)", () => {
  it("quincena pasada: calcula AL_DIA cuando todos los días tienen turno o DESCANSO", () => {
    const { allDates } = getFortnightBounds(2026, 10, "Q1"); // 2026-10-01..15
    const logs = allDates.map((d, idx) =>
      makeLog(d, idx % 6 === 0 ? "DESCANSO" : "AM")
    );

    const metrics = computeEmployeeFortnightMetrics(allDates, "2026-11-01", logs);

    expect(metrics.totalPastDays).toBe(15);
    expect(metrics.missingDays).toEqual([]);
    expect(metrics.missingCount).toBe(0);
    expect(metrics.status).toBe("AL_DIA");
    expect(metrics.registeredWorkdays + metrics.registeredRestDays).toBe(15);
  });

  it("quincena actual: solo evalúa días <= hoy e ignora días futuros", () => {
    const { allDates } = getFortnightBounds(2026, 11, "Q1"); // 2026-11-01..15
    const logs = [
      makeLog("2026-11-01", "AM"),
      makeLog("2026-11-02", "PM"),
      makeLog("2026-11-04", "DESCANSO"),
    ];

    // Hoy es 2026-11-05 -> días pasados: 01, 02, 03, 04, 05 (faltan 03 y 05; 06..15 son futuros)
    const metrics = computeEmployeeFortnightMetrics(allDates, "2026-11-05", logs);

    expect(metrics.totalPastDays).toBe(5);
    expect(metrics.missingDays).toEqual(["2026-11-03", "2026-11-05"]);
    expect(metrics.missingCount).toBe(2);
    expect(metrics.registeredWorkdays).toBe(2);
    expect(metrics.registeredRestDays).toBe(1);
    expect(metrics.status).toBe("PENDIENTE");
  });

  it("quincena futura: devuelve status PROXIMA y 0 días faltantes", () => {
    const { allDates } = getFortnightBounds(2027, 1, "Q1");
    const metrics = computeEmployeeFortnightMetrics(allDates, "2026-12-15", []);

    expect(metrics.totalPastDays).toBe(0);
    expect(metrics.missingDays).toEqual([]);
    expect(metrics.missingCount).toBe(0);
    expect(metrics.status).toBe("PROXIMA");
  });

  it("empleado nuevo ingresado a mitad de quincena: solo cuenta faltantes desde employee.createdAt", () => {
    const { allDates } = getFortnightBounds(2026, 11, "Q1"); // 2026-11-01..15
    const logs = [
      makeLog("2026-11-10", "AM"),
      makeLog("2026-11-12", "PM"),
    ];

    // Empleado creado el 2026-11-10; hoy es 2026-11-12 -> solo días 10, 11, 12 aplican (falta solo el 11)
    const metrics = computeEmployeeFortnightMetrics(
      allDates,
      "2026-11-12",
      logs,
      "2026-11-10"
    );

    expect(metrics.totalPastDays).toBe(3);
    expect(metrics.missingDays).toEqual(["2026-11-11"]);
    expect(metrics.missingCount).toBe(1);
    expect(metrics.status).toBe("PENDIENTE");

    // Si además tiene el 11 registrado -> AL_DIA (no marca 01..09 como faltantes)
    const allCovered = computeEmployeeFortnightMetrics(
      allDates,
      "2026-11-12",
      [...logs, makeLog("2026-11-11", "DESCANSO")],
      "2026-11-10"
    );
    expect(allCovered.missingDays).toEqual([]);
    expect(allCovered.status).toBe("AL_DIA");
  });
});

describe("GET /api/admin/employees-shift-status (multi-tenant, TZ Colombia y filtro por sede)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    payrollPeriodFindUniqueMock.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("TZ America/Bogota a las 23:30 (04:30 UTC del día siguiente): no marca el día siguiente como faltante prematuramente", async () => {
    // 2026-11-05 23:30:00 en Colombia (UTC-5) = 2026-11-06T04:30:00.000Z en UTC
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-06T04:30:00.000Z"));

    expect(toColombiaIsoDate(new Date())).toBe("2026-11-05");

    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "admin-1", role: "ADMIN", companyId: "company-A" },
    });

    // Empleado con turnos completos del 1 al 5 de noviembre (NO tiene el 6 aún)
    employeeFindManyMock.mockResolvedValueOnce([
      {
        id: "emp-tz",
        name: "Sofía Ramírez",
        documentNumber: "5005",
        role: "COACH",
        baseSalary: 1750905,
        locationId: "loc-1",
        companyId: "company-A",
        createdAt: new Date("2026-10-01T12:00:00.000Z"),
        location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
        workLogs: [
          makeLog("2026-11-01", "AM"),
          makeLog("2026-11-02", "AM"),
          makeLog("2026-11-03", "AM"),
          makeLog("2026-11-04", "AM"),
          makeLog("2026-11-05", "AM"),
        ],
      },
    ]);

    const res = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1"
      )
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.today).toBe("2026-11-05");
    expect(json.data.employees[0].missingDays).toEqual([]);
    expect(json.data.employees[0].status).toBe("AL_DIA");
  });

  it("aislamiento multi-tenant: excluye empleados de otra empresa y bloquea companyId ajeno con 403", async () => {
    getServerSessionMock.mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN", companyId: "company-A" },
    });

    // Intento de consultar otra empresa por query param -> 403
    const forbidden = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1&companyId=company-B"
      )
    );
    expect(forbidden.status).toBe(403);

    // Prisma devuelve empleados de 2 empresas; el endpoint filtra estrictamente por company-A
    employeeFindManyMock.mockResolvedValueOnce([
      {
        id: "emp-a",
        name: "Ana Empresa A",
        documentNumber: "1001",
        role: "COACH",
        baseSalary: 1750905,
        locationId: "loc-1",
        companyId: "company-A",
        location: { id: "loc-1", name: "CC Viva", costCenterCode: "046" },
        workLogs: [],
      },
      {
        id: "emp-b",
        name: "Beto Empresa B",
        documentNumber: "2002",
        role: "COACH",
        baseSalary: 1750905,
        locationId: "loc-2",
        companyId: "company-B",
        location: { id: "loc-2", name: "Otra Sede", costCenterCode: "999" },
        workLogs: [],
      },
    ]);

    const res = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1"
      )
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.employees).toHaveLength(1);
    expect(json.data.employees[0].employeeId).toBe("emp-a");
  });

  it("filtra correctamente por locationId", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "admin-1", role: "ADMIN", companyId: "company-A" },
    });

    employeeFindManyMock.mockResolvedValueOnce([
      {
        id: "emp-loc-1",
        name: "Carlos Viva",
        documentNumber: "3003",
        role: "ASESOR",
        baseSalary: 1750905,
        locationId: "loc-viva",
        companyId: "company-A",
        location: { id: "loc-viva", name: "CC Viva", costCenterCode: "046" },
        workLogs: [],
      },
    ]);

    const res = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1&locationId=loc-viva"
      )
    );

    expect(res.status).toBe(200);
    expect(employeeFindManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          locationId: "loc-viva",
        }),
      })
    );
    const json = await res.json();
    expect(json.data.employees).toHaveLength(1);
    expect(json.data.employees[0].locationName).toBe("CC Viva");
  });

  it("rechaza con 403 a EMPLOYEE y a SUPER_ADMIN sin companyId", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "emp-1", role: "EMPLOYEE" },
    });
    const empRes = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1"
      )
    );
    expect(empRes.status).toBe(403);

    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "super-1", role: "SUPER_ADMIN", companyId: null },
    });
    const superRes = await GET(
      new Request(
        "http://localhost:3000/api/admin/employees-shift-status?year=2026&month=11&period=Q1"
      )
    );
    expect(superRes.status).toBe(403);
  });
});
