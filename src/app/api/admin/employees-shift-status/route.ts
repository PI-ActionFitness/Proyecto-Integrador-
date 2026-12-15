import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ShiftTypeValue } from "@/lib/constants";
import {
  computeEmployeeFortnightMetrics,
  EmployeeFortnightStatusItem,
  EmployeeFortnightWorkLog,
  getFortnightBounds,
  pad2,
  toIsoDateUTC,
} from "@/lib/fortnight-status";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const QuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  period: z.enum(["Q1", "Q2"]),
  locationId: z.string().optional(),
  companyId: z.string().optional(),
});

function getTodayIsoColombia(): string {
  // Fecha local Colombia (UTC-5) para evaluar días pasados vs futuros
  const now = new Date();
  const bogota = new Date(now.getTime() - 5 * 60 * 60 * 1000);
  return bogota.toISOString().split("T")[0];
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "No autorizado. Inicia sesión." },
        { status: 401 }
      );
    }

    const userRole = String(session.user.role);
    const sessionCompanyId =
      (session.user as { companyId?: string | null }).companyId?.trim() || null;

    // Solo ADMIN (y SUPER_ADMIN si pertenece a una empresa)
    const isAllowed =
      userRole === "ADMIN" || (userRole === "SUPER_ADMIN" && Boolean(sessionCompanyId));

    if (!isAllowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. Se requieren permisos de administrador de empresa.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = QuerySchema.safeParse({
      year: searchParams.get("year"),
      month: searchParams.get("month"),
      period: searchParams.get("period"),
      locationId: searchParams.get("locationId") || undefined,
      companyId: searchParams.get("companyId") || undefined,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Parámetros de consulta inválidos.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const { year, month, period, locationId, companyId: requestedCompanyId } = parsed.data;

    // Aislamiento multi-tenant estricto: nunca permitir consultar otra empresa
    if (requestedCompanyId && sessionCompanyId && requestedCompanyId !== sessionCompanyId) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. No puedes consultar empleados de otra empresa.",
        },
        { status: 403 }
      );
    }

    const { startDay, endDay, fortnightStart, fortnightEnd, allDates } = getFortnightBounds(
      year,
      month,
      period
    );

    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    const cleanLocationId =
      locationId && locationId !== "ALL" && locationId.trim() !== ""
        ? locationId.trim()
        : undefined;

    const employeeWhere: Record<string, unknown> = {
      isActive: true,
    };
    if (cleanLocationId) {
      employeeWhere.locationId = cleanLocationId;
    }

    const periodCode = `${year}-${pad2(month)}-${period}`;

    const [rawEmployees, periodRecord] = await Promise.all([
      prisma.employee.findMany({
        where: employeeWhere,
        orderBy: { name: "asc" },
        include: {
          location: true,
          workLogs: {
            where: {
              date: {
                gte: startDate,
                lte: endDate,
              },
            },
            include: {
              location: true,
            },
            orderBy: { date: "asc" },
          },
        },
      }),
      prisma.payrollPeriod.findUnique({
        where: { periodCode },
      }),
    ]);

    // Filtrado estricto multi-tenant por companyId de la sesión cuando la entidad tiene companyId
    const scopedEmployees = rawEmployees.filter((emp) => {
      const empCompanyId = (emp as { companyId?: string | null }).companyId;
      if (sessionCompanyId && empCompanyId !== undefined) {
        return empCompanyId === sessionCompanyId;
      }
      return true;
    });

    const today = getTodayIsoColombia();
    const isPeriodClosed =
      periodRecord?.status === "CERRADA" || periodRecord?.status === "PAGADA";

    const employees: EmployeeFortnightStatusItem[] = scopedEmployees.map((emp) => {
      const normalizedLogs: EmployeeFortnightWorkLog[] = emp.workLogs.map((log) => ({
        id: log.id,
        employeeId: log.employeeId,
        date: toIsoDateUTC(log.date),
        shiftType: log.shiftType as ShiftTypeValue,
        startTime1: log.startTime1,
        endTime1: log.endTime1,
        startTime2: log.startTime2 ?? null,
        endTime2: log.endTime2 ?? null,
        hoursWorked: log.hoursWorked,
        totalPayment: log.totalPayment,
        isHoliday: log.isHoliday,
        isClosed: log.isClosed || isPeriodClosed,
        locationId: log.locationId ?? null,
        locationName: log.location?.name ?? null,
        costCenterCode: log.location?.costCenterCode ?? null,
      }));

      const metrics = computeEmployeeFortnightMetrics(allDates, today, normalizedLogs);

      return {
        employeeId: emp.id,
        name: emp.name,
        documentNumber: emp.documentNumber,
        role: emp.role,
        baseSalary: emp.baseSalary,
        locationId: emp.locationId ?? null,
        locationName: emp.location?.name ?? null,
        costCenterCode: emp.location?.costCenterCode ?? null,
        ...metrics,
        workLogs: normalizedLogs,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          fortnightStart,
          fortnightEnd,
          today,
          periodCode,
          isPeriodClosed,
          periodStatus: periodRecord?.status || "EN_CURSO",
          employees,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in GET /api/admin/employees-shift-status:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Error al consultar el estado de turnos por empleado.",
      },
      { status: 500 }
    );
  }
}
