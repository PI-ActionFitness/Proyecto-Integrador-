import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { computePeriodSupplements, computeShiftPay } from "@/lib/payroll";
import { firstZodMessage } from "@/lib/worklog-rules";
import type { Prisma } from "@/generated/prisma/client";
import { isRole } from "@/lib/enum-guards";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ConsolidatedQuerySchema = z.object({
  year: z.coerce.number({ error: "Año inválido" }).int("Año inválido").min(2020, "Año inválido").max(2100, "Año inválido"),
  month: z.coerce.number({ error: "Mes inválido" }).int("Mes inválido").min(1, "Mes inválido").max(12, "Mes inválido"),
  period: z.enum(["ALL", "Q1", "Q2"], { error: "Periodo inválido" }),
  locationId: z.string().optional(),
  role: z.string().optional(),
});

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Acceso denegado. Se requieren permisos de Gerente (ADMIN)" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const now = new Date();
    // Parámetros ausentes toman el mes actual y periodo completo.
    const parsed = ConsolidatedQuerySchema.safeParse({
      year: searchParams.get("year") || String(now.getFullYear()),
      month: searchParams.get("month") || String(now.getMonth() + 1),
      period: searchParams.get("period") || "ALL",
      locationId: searchParams.get("locationId") ?? undefined,
      role: searchParams.get("role") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: firstZodMessage(parsed.error) }, { status: 400 });
    }
    const { year, month, period } = parsed.data;
    const locationId = parsed.data.locationId?.trim();
    const role = parsed.data.role?.trim();

    // Rango de fechas según el período (Mes completo, Q1: 1-15, Q2: 16-fin)
    const isQ1 = period === "Q1";
    const isQ2 = period === "Q2";
    const startDay = isQ2 ? 16 : 1;
    const endDay = isQ1 ? 15 : new Date(Date.UTC(year, month, 0)).getUTCDate();

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    // Resolver ID real de la sede si se envía nombre o UUID
    let targetLocId: string | null = null;
    if (locationId && locationId !== "ALL" && locationId !== "") {
      const foundLoc = await prisma.location.findFirst({
        where: {
          OR: [
            { id: locationId },
            { name: { equals: locationId, mode: "insensitive" } },
          ],
        },
      });
      targetLocId = foundLoc ? foundLoc.id : locationId;
    }

    const workLogsWhere: Prisma.WorkLogWhereInput = {
      date: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (targetLocId) {
      workLogsWhere.locationId = targetLocId;
    }

    const employeeWhere: Prisma.EmployeeWhereInput = {};
    if (role && role !== "ALL" && role !== "") {
      if (!isRole(role)) {
        return NextResponse.json({ error: "Rol inválido" }, { status: 400 });
      }
      employeeWhere.role = role;
    }

    if (targetLocId) {
      employeeWhere.AND = [
        {
          OR: [
            { locationId: targetLocId },
            {
              workLogs: {
                some: {
                  locationId: targetLocId,
                  date: { gte: startDate, lte: endDate },
                },
              },
            },
          ],
        },
      ];
    }

    // Consultamos los empleados con sus sedes, usuario y turnos
    const employees = await prisma.employee.findMany({
      where: employeeWhere,
      orderBy: { name: "asc" },
      include: {
        location: true,
        user: {
          select: {
            id: true,
            email: true,
            status: true,
            role: true,
            createdAt: true,
          },
        },
        workLogs: {
          where: workLogsWhere,
          include: {
            location: true,
          },
          orderBy: { date: "asc" },
        },
      },
    });

    const consolidated = employees.map((emp) => {
      const logs = emp.workLogs;

      let totalPayment = 0;
      for (const l of logs) totalPayment += l.totalPayment;
      const sup = computePeriodSupplements(emp.baseSalary, logs);

      return {
        employee: {
          id: emp.id,
          name: emp.name,
          documentNumber: emp.documentNumber,
          role: emp.role,
          baseSalary: emp.baseSalary,
          isActive: emp.isActive,
          locationId: emp.locationId,
          location: emp.location,
          email: emp.user?.email || null,
          user: emp.user,
        },
        metrics: {
          totalHoursWorked: round2(sup.hoursWorked),
          totalOvertimeHours: round2(sup.overtimeHours),
          totalHolidayHours: round2(sup.holidayHours),
          totalNightHours: round2(sup.nightHours),
          totalPayment: Math.round(totalPayment),
          // Lo que se paga encima del salario fijo (recargos, extras, días extra).
          supplementary: sup.supplementary,
          shiftsCount: logs.length,
        },
        workLogs: logs.map((l) => ({
          ...l,
          supplementaryPayment: Math.round(computeShiftPay(emp.baseSalary, l).supplementary),
        })),
      };
    });

    return NextResponse.json({
      year,
      month,
      locationId: locationId || "ALL",
      role: role || "ALL",
      period,
      consolidated,
    });
  } catch (error) {
    console.error("Error fetching consolidated admin data:", error);
    return NextResponse.json(
      { error: "Error al consultar la información consolidada" },
      { status: 500 }
    );
  }
}
