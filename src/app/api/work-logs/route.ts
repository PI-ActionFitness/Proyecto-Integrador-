import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPeriodClosedForDate } from "@/lib/payroll-period-utils";
import type { ShiftType } from "@/generated/prisma/client";
import { WorkLogSchema } from "@/lib/validations";
import { evaluateWorkLog, firstZodMessage, workLogDayBounds } from "@/lib/worklog-rules";
import { errorCodeOf } from "@/lib/user-error-message";

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "No autorizado. Inicia sesión" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const paramEmployeeId = searchParams.get("employeeId");

    // REGLA DE SEGURIDAD:
    // Si es EMPLEADO, solo puede consultar sus propios registros
    let targetEmployeeId = paramEmployeeId;
    if (session.user.role === "EMPLOYEE") {
      targetEmployeeId = session.user.employeeId || "unauthorized";
    }

    const where = targetEmployeeId ? { employeeId: targetEmployeeId } : {};

    const workLogs = await prisma.workLog.findMany({
      where,
      include: {
        employee: {
          include: {
            location: true,
          },
        },
        location: true,
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(workLogs);
  } catch (error) {
    console.error("Error fetching work logs:", error);
    return NextResponse.json(
      { error: "Error al consultar los registros de turnos" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "No autorizado. Inicia sesión" },
        { status: 401 },
      );
    }

    const body = await request.json();

    // 1. VALIDACIÓN ZOD EN EL BACKEND:
    // Se ejecuta al inicio de la petición antes de cualquier otra validación
    const parsed = WorkLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodMessage(parsed.error) }, { status: 400 });
    }

    // isHoliday del cliente se ignora: el festivo se detecta en el servidor.
    const {
      locationId,
      date,
      shiftType,
      startTime1,
      endTime1,
      startTime2,
      endTime2,
      authorizedBy,
      authorizedNovedad = false,
      isExtraDay = false,
    } = parsed.data;
    let employeeId = parsed.data.employeeId;

    // REGLA DE SEGURIDAD:
    // Si es EMPLEADO, únicamente puede registrar turnos para su propio perfil
    if (session.user.role === "EMPLOYEE") {
      if (!session.user.employeeId) {
        return NextResponse.json(
          { error: "Tu usuario no está vinculado a un perfil de empleado" },
          { status: 403 },
        );
      }
      employeeId = session.user.employeeId;
    }

    if (!employeeId || !date || !shiftType) {
      return NextResponse.json(
        { error: "Empleado, fecha y tipo de turno son requeridos" },
        { status: 400 },
      );
    }

    if (!authorizedBy || !String(authorizedBy).trim()) {
      return NextResponse.json(
        { error: "El campo 'Persona que Autoriza' es obligatorio" },
        { status: 400 },
      );
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "El empleado no existe" },
        { status: 404 },
      );
    }

    // VERIFICACIÓN DE PERÍODO / QUINCENA CERRADA:
    // Si la quincena de esta fecha ya fue cerrada por la Gerencia, se prohíbe crear turnos
    // BLOQUEO LEGAL POR CIERRE DE QUINCENA
    const periodCheck = await isPeriodClosedForDate(date, prisma);
    if (periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: La quincena ${periodCheck.periodCode} ya ha sido CERRADA y PAGADA por la Gerencia (Cerrada por ${periodCheck.closedByEmail || "Gerencia"}). No se pueden agregar nuevos registros en un período cerrado.`,
        },
        { status: 403 },
      );
    }

    const { startOfDay, endOfDay } = workLogDayBounds(date);
    const sameDayShifts = await prisma.workLog.findMany({
      where: { employeeId, date: { gte: startOfDay, lte: endOfDay } },
    });

    const evaluation = evaluateWorkLog(
      { employee, date, shiftType, startTime1, endTime1, startTime2, endTime2, authorizedNovedad },
      sameDayShifts,
    );
    if (!evaluation.ok) {
      return NextResponse.json({ error: evaluation.error }, { status: 400 });
    }
    const { times, calculation, isHoliday: resolvedIsHoliday, isWeekendOrHoliday } = evaluation;

    // Resolver Sede de Trabajo: Si no se envía explícitamente, usar la sede principal del empleado
    let targetLocationId = locationId;
    if (!targetLocationId && employee.locationId) {
      targetLocationId = employee.locationId;
    }

    // Seguridad en Persona que Autoriza: Si la petición viene de un empleado, queda bloqueado estrictamente en el backend
    let finalAuthorizedBy = authorizedBy
      ? String(authorizedBy).trim()
      : "Gerencia / Coordinación Action Fitness";
    if (session.user.role === "EMPLOYEE") {
      finalAuthorizedBy = "Gerencia / Coordinación Action Fitness";
    }
    if (authorizedNovedad && isWeekendOrHoliday && shiftType === "PM") {
      if (!finalAuthorizedBy.includes("Novedad")) {
        finalAuthorizedBy = `${finalAuthorizedBy} [Novedad FDS Autorizada]`;
      }
    }

    const workLog = await prisma.workLog.create({
      data: {
        employeeId,
        locationId: targetLocationId || undefined,
        date: new Date(date),
        shiftType: shiftType as ShiftType,
        ...times,
        authorizedBy: finalAuthorizedBy,
        updatedBy:
          session.user.email ||
          (session.user.role === "ADMIN" ? "admin@actionfitness.com" : null),
        hoursWorked: calculation.hoursWorked,
        isHoliday: resolvedIsHoliday,
        isExtraDay,
        totalPayment: calculation.totalPayment,
      },
      include: {
        employee: {
          include: {
            location: true,
          },
        },
        location: true,
      },
    });

    return NextResponse.json(
      {
        workLog,
        calculation,
      },
      { status: 201 },
    );
  } catch (error) {
    if (errorCodeOf(error) === "P2002") {
      return NextResponse.json(
        {
          error:
            "Error: Ya existe un turno registrado para este colaborador en esta fecha y horario de inicio.",
        },
        { status: 400 },
      );
    }
    console.error("Error creating work log:", error);
    return NextResponse.json(
      { error: "Error al guardar el registro de turno" },
      { status: 500 },
    );
  }
}
