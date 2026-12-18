import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LocationCreateSchema } from "@/lib/validations";
import { getColombiaDate, getFortnightBounds } from "@/lib/fortnight-status";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getSessionCompanyId(user: { companyId?: string | null }): string | null {
  const id = user.companyId?.trim();
  return id ? id : null;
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
    const companyId = getSessionCompanyId(session.user);

    // Regla MVP: SUPER_ADMIN sin contexto de empresa o usuario sin companyId -> 403
    if (!companyId || (userRole !== "ADMIN" && userRole !== "EMPLOYEE")) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. Se requiere una empresa válida en la sesión.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const isAdmin = userRole === "ADMIN";
    const where: { companyId: string; isActive?: boolean } = { companyId };

    // EMPLOYEE siempre recibe solo sedes activas; ADMIN puede pedir todas o solo activas
    if (!isAdmin || activeOnly) {
      where.isActive = true;
    }

    if (!isAdmin) {
      const locations = await prisma.location.findMany({
        where,
        orderBy: { name: "asc" },
      });
      return NextResponse.json(locations);
    }

    // Para ADMIN: incluir conteo de empleados activos y turnos del período quincenal actual
    const bogotaNow = getColombiaDate();
    const year = bogotaNow.getFullYear();
    const month = bogotaNow.getMonth() + 1;
    const period = bogotaNow.getDate() <= 15 ? "Q1" : "Q2";
    const { startDay, endDay } = getFortnightBounds(year, month, period);
    const startDate = new Date(Date.UTC(year, month - 1, startDay, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month - 1, endDay, 23, 59, 59, 999));

    const locations = await prisma.location.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            employees: {
              where: { isActive: true },
            },
            workLogs: {
              where: {
                date: {
                  gte: startDate,
                  lte: endDate,
                },
              },
            },
          },
        },
      },
    });

    const enriched = locations.map((loc) => ({
      ...loc,
      activeEmployeesCount: loc._count.employees,
      currentPeriodWorkLogsCount: loc._count.workLogs,
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("Error in GET /api/locations:", error);
    return NextResponse.json(
      { success: false, error: "Error al consultar las sedes" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "No autorizado. Inicia sesión." },
        { status: 401 }
      );
    }

    const userRole = String(session.user.role);
    const companyId = getSessionCompanyId(session.user);

    if (userRole !== "ADMIN" || !companyId) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. Solo un ADMIN con empresa asignada puede crear sedes.",
        },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Cuerpo JSON inválido." },
        { status: 400 }
      );
    }

    const normalizedBody =
      body && typeof body === "object"
        ? {
            ...(body as Record<string, unknown>),
            ...("costCenterCode" in (body as Record<string, unknown>) &&
            typeof (body as Record<string, unknown>).costCenterCode === "number"
              ? {
                  costCenterCode: String(
                    (body as Record<string, unknown>).costCenterCode
                  ),
                }
              : {}),
          }
        : body;

    const parsed = LocationCreateSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Datos de sede inválidos.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const { name, costCenterCode } = parsed.data;

    // Verificar unicidad por companyId (nombre o código de centro de costos, activas o inactivas)
    const duplicate = await prisma.location.findFirst({
      where: {
        companyId,
        OR: [
          { name: { equals: name, mode: "insensitive" } },
          { costCenterCode: { equals: costCenterCode, mode: "insensitive" } },
        ],
      },
    });

    if (duplicate) {
      const isSameCode =
        duplicate.costCenterCode.toLowerCase() === costCenterCode.toLowerCase();
      const statusHint = duplicate.isActive ? "" : " (actualmente inactiva)";
      const message = isSameCode
        ? `Ya existe una sede con el centro de costos "${duplicate.costCenterCode}" (${duplicate.name}${statusHint}) en tu empresa.`
        : `Ya existe una sede con el nombre "${duplicate.name}" (CC ${duplicate.costCenterCode}${statusHint}) en tu empresa.`;

      return NextResponse.json(
        {
          success: false,
          error: message,
          existing: {
            id: duplicate.id,
            companyId: duplicate.companyId,
            name: duplicate.name,
            costCenterCode: duplicate.costCenterCode,
            isActive: duplicate.isActive,
          },
        },
        { status: 409 }
      );
    }

    const created = await prisma.location.create({
      data: {
        companyId,
        name,
        costCenterCode,
        isActive: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          ...created,
          activeEmployeesCount: 0,
          currentPeriodWorkLogsCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error in POST /api/locations:", error);
    return NextResponse.json(
      { success: false, error: "Error al crear la sede." },
      { status: 500 }
    );
  }
}
