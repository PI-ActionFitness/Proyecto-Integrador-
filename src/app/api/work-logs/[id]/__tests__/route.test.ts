import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { PUT } from "../route";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";
import { calculateShiftWithTimes } from "@/lib/calculations";
import { getShiftScheduleForDate } from "@/lib/constants";

const asMock = (fn: unknown): Mock => fn as Mock;

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: { findUnique: vi.fn() },
    workLog: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    payrollPeriod: { findUnique: vi.fn() },
  },
}));

const BASE_SALARY = 1_750_905;

// Turno guardado: lunes 2026-10-05, AM 05:00-13:00, aseador.
const storedLog = {
  id: "log-1",
  employeeId: "emp-1",
  locationId: "loc-1",
  date: new Date("2026-10-05T00:00:00.000Z"),
  shiftType: "AM",
  startTime1: "05:00",
  endTime1: "13:00",
  startTime2: null,
  endTime2: null,
  hoursWorked: 8,
  isHoliday: false,
  isClosed: false,
};

function putRequest(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/work-logs/log-1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const params = { params: Promise.resolve({ id: "log-1" }) };

describe("PUT /api/work-logs/[id] — mismas reglas que el POST (E2.3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    asMock(getServerSession).mockResolvedValue({
      user: { id: "admin-1", email: "admin@actionfitness.com", role: "ADMIN" },
    });
    asMock(prisma.workLog.findUnique).mockResolvedValue(storedLog);
    asMock(prisma.employee.findUnique).mockResolvedValue({
      id: "emp-1",
      role: "ASEADOR",
      baseSalary: BASE_SALARY,
      locationId: "loc-1",
    });
    asMock(prisma.payrollPeriod.findUnique).mockResolvedValue(null);
    asMock(prisma.workLog.findMany).mockResolvedValue([storedLog]);
    asMock(prisma.workLog.update).mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ ...storedLog, ...data }),
    );
  });

  it("devuelve el mensaje de Zod, no el JSON del error, si el tipo de turno es inválido", async () => {
    const res = await PUT(putRequest({ shiftType: "TURNO_INEXISTENTE" }), params);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Selecciona un tipo de turno válido");
  });

  it("rechaza un horario que se cruza con otro turno del mismo día", async () => {
    asMock(prisma.workLog.findMany).mockResolvedValue([
      storedLog,
      { ...storedLog, id: "log-2", shiftType: "PM", startTime1: "14:00", endTime1: "18:00", hoursWorked: 4 },
    ]);
    const res = await PUT(putRequest({ shiftType: "INTERMEDIO", startTime1: "10:00", endTime1: "15:00" }), params);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/ya tiene un turno registrado en este horario/);
    expect(prisma.workLog.update).not.toHaveBeenCalled();
  });

  it("no se considera solapado consigo mismo al mover su propio horario", async () => {
    const res = await PUT(putRequest({ startTime1: "06:00", endTime1: "14:00" }), params);
    expect(res.status).toBe(200);
  });

  it("rechaza más de 2 horas extra en el turno", async () => {
    const res = await PUT(putRequest({ startTime1: "05:00", endTime1: "17:00" }), params);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/más de 2 horas extras al día/);
  });

  it("rechaza superar 2 horas extra sumando los demás turnos del día", async () => {
    asMock(prisma.workLog.findMany).mockResolvedValue([
      storedLog,
      { ...storedLog, id: "log-2", shiftType: "PM", startTime1: "14:00", endTime1: "17:00", hoursWorked: 3 },
    ]);
    const res = await PUT(putRequest({ startTime1: "05:00", endTime1: "13:00" }), params);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/prohíbe terminantemente exceder 2 horas extras/);
  });

  it("rechaza un turno partido en sábado", async () => {
    asMock(prisma.workLog.findUnique).mockResolvedValue({ ...storedLog, date: new Date("2026-10-10T00:00:00.000Z") });
    const res = await PUT(putRequest({ shiftType: "PARTIDO" }), params);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Los turnos partidos solo se laboran de lunes a viernes");
  });

  it("acepta el payload real del modal (locationId null quita la sede)", async () => {
    const res = await PUT(
      putRequest({ shiftType: "AM", startTime1: "05:00", endTime1: "13:00", startTime2: null, endTime2: null, locationId: null }),
      params,
    );
    expect(res.status).toBe(200);
    const { data } = asMock(prisma.workLog.update).mock.calls[0][0] as { data: { locationId: string | null } };
    expect(data.locationId).toBeNull();
  });

  it("guarda la marca de día extra al editar", async () => {
    const res = await PUT(putRequest({ isExtraDay: true }), params);
    expect(res.status).toBe(200);
    const { data } = asMock(prisma.workLog.update).mock.calls[0][0] as { data: { isExtraDay: boolean } };
    expect(data.isExtraDay).toBe(true);
  });

  it("al cambiar el tipo sin enviar horas, usa el horario del tipo nuevo y no el guardado", async () => {
    asMock(prisma.workLog.findMany).mockResolvedValue([storedLog]);
    const res = await PUT(putRequest({ shiftType: "PM" }), params);
    expect(res.status).toBe(200);
    const pm = getShiftScheduleForDate("PM", "2026-10-05");
    const { data } = asMock(prisma.workLog.update).mock.calls[0][0] as { data: { startTime1: string; endTime1: string } };
    expect({ start: data.startTime1, end: data.endTime1 }).toEqual({ start: pm.startTime1, end: pm.endTime1 });
  });

  it("paga el recargo del día siguiente si el turno cruza a un domingo", async () => {
    const saturday = "2026-10-10";
    asMock(prisma.workLog.findUnique).mockResolvedValue({ ...storedLog, date: new Date(`${saturday}T00:00:00.000Z`) });
    asMock(prisma.workLog.findMany).mockResolvedValue([]);

    const res = await PUT(putRequest({ shiftType: "INTERMEDIO", startTime1: "18:00", endTime1: "02:00" }), params);
    expect(res.status).toBe(200);

    const expected = calculateShiftWithTimes(BASE_SALARY, "18:00", "02:00", null, null, false, true, saturday);
    const withoutNextDay = calculateShiftWithTimes(BASE_SALARY, "18:00", "02:00", null, null, false, false, saturday);
    expect(expected.totalPayment).not.toBe(withoutNextDay.totalPayment);

    const { data } = asMock(prisma.workLog.update).mock.calls[0][0] as { data: { totalPayment: number } };
    expect(data.totalPayment).toBe(expected.totalPayment);
  });
});
