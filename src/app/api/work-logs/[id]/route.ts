import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPeriodClosedForDate } from "@/lib/payroll-period-utils";
import { logAudit } from "@/lib/audit";
import { isShiftType } from "@/lib/enum-guards";
import { WorkLogUpdateSchema } from "@/lib/validations";
import { evaluateWorkLog, firstZodMessage, workLogDayBounds } from "@/lib/worklog-rules";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;

    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA:
    const periodCheck = await isPeriodClosedForDate(workLog.date, prisma);
    if (workLog.isClosed || periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: Este turno pertenece a la quincena ${periodCheck.periodCode}, la cual ya ha sido CERRADA y PAGADA (Cerrada por ${periodCheck.closedByEmail || "Gerencia"}). No puede ser eliminado.`,
        },
        { status: 403 }
      );
    }

    // Si es un empleado, solo puede eliminar sus propios registros
    if (session.user.role === "EMPLOYEE" && workLog.employeeId !== session.user.employeeId) {
      return NextResponse.json(
        { error: "No tienes permiso para eliminar registros de otros empleados" },
        { status: 403 }
      );
    }

    await prisma.workLog.delete({
      where: { id },
    });

    await logAudit({
      userId: session.user.email,
      action: "DELETE_WORKLOG",
      resource: `WorkLog:${id}`,
      oldValues: {
        employeeId: workLog.employeeId,
        date: workLog.date,
        shiftType: workLog.shiftType,
        hoursWorked: workLog.hoursWorked,
        totalPayment: workLog.totalPayment,
      },
      ipAddress: request.headers.get("x-forwarded-for") || null,
    });

    return NextResponse.json({ message: "Registro eliminado con éxito" });
  } catch (error) {
    console.error("Error deleting work log:", error);
    return NextResponse.json(
      { error: "Error al eliminar el registro" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión" }, { status: 401 });
    }

    const { id } = await params;
    const workLog = await prisma.workLog.findUnique({
      where: { id },
    });

    if (!workLog) {
      return NextResponse.json({ error: "El registro no existe" }, { status: 404 });
    }

    // BLOQUEO LEGAL POR CIERRE DE QUINCENA
    const periodCheck = await isPeriodClosedForDate(workLog.date, prisma);
    if (workLog.isClosed || periodCheck.isClosed) {
      return NextResponse.json(
        {
          error: `Acción denegada: Este turno pertenece a la quincena ${periodCheck.periodCode}, la cual ya ha sido CERRADA y PAGADA por la Gerencia. No se permiten modificaciones.`,
        },
        { status: 403 }
      );
    }

    // Seguridad: Solo el Administrador o Gerencia puede modificar turnos registrados
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado: Solo el Administrador o Gerencia puede modificar turnos ya registrados" },
        { status: 403 }
      );
    }

    const parsed = WorkLogUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodMessage(parsed.error) }, { status: 400 });
    }
    const input = parsed.data;

    const employee = await prisma.employee.findUnique({
      where: { id: workLog.employeeId },
    });

    if (!employee) {
      return NextResponse.json({ error: "Empleado no encontrado" }, { status: 404 });
    }

    const shiftType = input.shiftType ?? workLog.shiftType;
    if (!isShiftType(shiftType)) {
      return NextResponse.json({ error: "Tipo de turno inválido" }, { status: 400 });
    }

    // Si cambia el tipo y no llegan horas, se usan las del tipo nuevo, no las guardadas.
    const keepStoredTimes = input.shiftType === undefined || input.shiftType === workLog.shiftType;
    const fromStored = <T,>(value: T) => (keepStoredTimes ? value : null);

    const { startOfDay, endOfDay } = workLogDayBounds(workLog.date);
    const sameDayShifts = (
      await prisma.workLog.findMany({
        where: { employeeId: workLog.employeeId, date: { gte: startOfDay, lte: endOfDay } },
      })
    ).filter((log) => log.id !== id);

    const evaluation = evaluateWorkLog(
      {
        employee,
        date: workLog.date,
        shiftType,
        startTime1: input.startTime1 ?? fromStored(workLog.startTime1),
        endTime1: input.endTime1 ?? fromStored(workLog.endTime1),
        startTime2: input.startTime2 ?? fromStored(workLog.startTime2),
        endTime2: input.endTime2 ?? fromStored(workLog.endTime2),
        authorizedNovedad: input.authorizedNovedad ?? workLog.authorizedBy?.includes("Novedad") ?? false,
      },
      sameDayShifts,
    );
    if (!evaluation.ok) {
      return NextResponse.json({ error: evaluation.error }, { status: 400 });
    }
    const { times, calculation, isHoliday } = evaluation;
    const locationId = input.locationId !== undefined ? input.locationId : workLog.locationId;

    const updated = await prisma.workLog.update({
      where: { id },
      data: {
        shiftType,
        ...times,
        isHoliday,
        isExtraDay: input.isExtraDay ?? workLog.isExtraDay,
        locationId: locationId || null,
        hoursWorked: calculation.hoursWorked,
        totalPayment: calculation.totalPayment,
        updatedBy: session.user.email || "admin@actionfitness.com",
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

    await logAudit({
      userId: session.user.email,
      action: "UPDATE_WORKLOG",
      resource: `WorkLog:${id}`,
      oldValues: {
        shiftType: workLog.shiftType,
        startTime1: workLog.startTime1,
        endTime1: workLog.endTime1,
        startTime2: workLog.startTime2,
        endTime2: workLog.endTime2,
        locationId: workLog.locationId,
        hoursWorked: workLog.hoursWorked,
        totalPayment: workLog.totalPayment,
        isExtraDay: workLog.isExtraDay,
      },
      newValues: {
        shiftType: updated.shiftType,
        startTime1: updated.startTime1,
        endTime1: updated.endTime1,
        startTime2: updated.startTime2,
        endTime2: updated.endTime2,
        locationId: updated.locationId,
        hoursWorked: updated.hoursWorked,
        totalPayment: updated.totalPayment,
        isExtraDay: updated.isExtraDay,
      },
      ipAddress: request.headers.get("x-forwarded-for") || null,
    });

    return NextResponse.json({
      success: true,
      message: "Turno actualizado exitosamente",
      workLog: updated,
      calculation,
    });
  } catch (error) {
    console.error("Error updating work log:", error);
    return NextResponse.json(
      { error: "Error al actualizar el registro de turno" },
      { status: 500 }
    );
  }
}
