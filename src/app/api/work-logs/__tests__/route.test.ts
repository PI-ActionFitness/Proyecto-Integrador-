import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { POST } from "../route";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";

// Las dependencias están mockeadas con vi.fn(); esto expone la API de mock con tipos.
const asMock = (fn: unknown): Mock => fn as Mock;

vi.mock("next-auth/next", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: {
      findUnique: vi.fn(),
    },
    workLog: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    payrollPeriod: {
      findUnique: vi.fn(),
    },
  },
}));

describe("POST /api/work-logs - Pruebas de Integración de Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1) Registro exitoso de turno: debe retornar HTTP 201 y el turno calculado", async () => {
    // 1. Mock de sesión activa como ADMIN
    asMock(getServerSession).mockResolvedValue({
      user: {
        id: "admin-1",
        email: "admin@actionfitness.com",
        role: "ADMIN",
      },
    });

    // 2. Mock de empleado existente
    asMock(prisma.employee.findUnique).mockResolvedValue({
      id: "emp-1",
      name: "Milton Escamilla",
      role: "COACH",
      baseSalary: 1750905,
      locationId: "loc-1",
    });

    // 3. Mock de período abierto (no cerrado)
    asMock(prisma.payrollPeriod.findUnique).mockResolvedValue(null);

    // 4. Mock de turnos previos del día (sin turnos previos)
    asMock(prisma.workLog.findMany).mockResolvedValue([]);

    // 5. Mock de creación de turno
    asMock(prisma.workLog.create).mockImplementation(({ data }: { data: Record<string, unknown> }) => {
      return Promise.resolve({
        id: "log-1",
        ...data,
        employee: {
          id: "emp-1",
          name: "Milton Escamilla",
          role: "COACH",
        },
      });
    });

    const request = new Request("http://localhost:3000/api/work-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: "emp-1",
        date: "2026-10-05", // Lunes hábil
        shiftType: "AM",
        startTime1: "05:00",
        endTime1: "13:00",
        authorizedBy: "Gerencia Action Fitness",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(201);
    expect(json.workLog).toBeDefined();
    expect(json.workLog.id).toBe("log-1");
    expect(json.calculation).toBeDefined();
    expect(json.calculation.hoursWorked).toBe(8);
  });

  it("2) Rechazo de registro en quincena cerrada: debe retornar HTTP 403 Forbidden", async () => {
    // 1. Mock de sesión
    asMock(getServerSession).mockResolvedValue({
      user: {
        id: "admin-1",
        email: "admin@actionfitness.com",
        role: "ADMIN",
      },
    });

    // 2. Mock de empleado
    asMock(prisma.employee.findUnique).mockResolvedValue({
      id: "emp-1",
      name: "Milton Escamilla",
      role: "COACH",
      baseSalary: 1750905,
    });

    // 3. Mock de quincena en estado CERRADA
    asMock(prisma.payrollPeriod.findUnique).mockResolvedValue({
      id: "period-1",
      periodCode: "2026-10-Q1",
      status: "CERRADA",
      closedByEmail: "gerente@actionfitness.com",
    });

    const request = new Request("http://localhost:3000/api/work-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: "emp-1",
        date: "2026-10-05",
        shiftType: "AM",
        startTime1: "05:00",
        endTime1: "13:00",
        authorizedBy: "Gerencia Action Fitness",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.error).toContain("CERRADA");
  });

  it("3) Rechazo por solapamiento de turno: debe retornar HTTP 400 Bad Request si el horario se cruza", async () => {
    // 1. Mock de sesión
    asMock(getServerSession).mockResolvedValue({
      user: {
        id: "admin-1",
        email: "admin@actionfitness.com",
        role: "ADMIN",
      },
    });

    // 2. Mock de empleado
    asMock(prisma.employee.findUnique).mockResolvedValue({
      id: "emp-1",
      name: "Milton Escamilla",
      role: "COACH",
      baseSalary: 1750905,
    });

    // 3. Mock de período abierto
    asMock(prisma.payrollPeriod.findUnique).mockResolvedValue(null);

    // 4. Mock de turno preexistente en el mismo día (05:00 a 13:00)
    asMock(prisma.workLog.findMany).mockResolvedValue([
      {
        id: "log-existente",
        employeeId: "emp-1",
        date: new Date("2026-10-05T00:00:00.000Z"),
        shiftType: "AM",
        startTime1: "05:00",
        endTime1: "13:00",
        hoursWorked: 8,
      },
    ]);

    // 5. Intento de registrar un nuevo turno que se solapa (ej. 10:00 a 18:00)
    const request = new Request("http://localhost:3000/api/work-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: "emp-1",
        date: "2026-10-05",
        shiftType: "INTERMEDIO",
        startTime1: "10:00",
        endTime1: "18:00",
        authorizedBy: "Gerencia Action Fitness",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain("ya tiene un turno registrado en este horario");
  });

  it("4) Validación Zod en Backend: debe retornar HTTP 400 si el payload viola el esquema", async () => {
    asMock(getServerSession).mockResolvedValue({
      user: { id: "admin-1", email: "admin@actionfitness.com", role: "ADMIN" },
    });

    const request = new Request("http://localhost:3000/api/work-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: "", // Vacío -> Viola esquema
        date: "2026-10-05",
        shiftType: "TURNO_INEXISTENTE", // Inválido
        startTime1: "05:00",
        endTime1: "13:00",
        authorizedBy: "",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    // Debe ser el mensaje legible de la primera regla, no el JSON del error de Zod.
    expect(json.error).toBe("Debes seleccionar un colaborador");
  });

  it("5) Bloqueo de doble registro (Race Condition P2002): debe retornar HTTP 400 controlado", async () => {
    asMock(getServerSession).mockResolvedValue({
      user: { id: "admin-1", email: "admin@actionfitness.com", role: "ADMIN" },
    });

    asMock(prisma.employee.findUnique).mockResolvedValue({
      id: "emp-1",
      name: "Milton Escamilla",
      role: "COACH",
      baseSalary: 1750905,
    });
    asMock(prisma.payrollPeriod.findUnique).mockResolvedValue(null);
    asMock(prisma.workLog.findMany).mockResolvedValue([]);

    // Simular error P2002 de Prisma (Unique constraint violation)
    const p2002Error = Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
    asMock(prisma.workLog.create).mockRejectedValue(p2002Error);

    const request = new Request("http://localhost:3000/api/work-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: "emp-1",
        date: "2026-10-05",
        shiftType: "AM",
        startTime1: "05:00",
        endTime1: "13:00",
        authorizedBy: "Gerencia Action Fitness",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toContain("Ya existe un turno registrado");
  });
});
