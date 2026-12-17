import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LocationUpdateSchema } from "@/lib/validations";

function getSessionCompanyId(user: { companyId?: string | null }): string | null {
  const id = user.companyId?.trim();
  return id ? id : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
          error: "Acceso denegado. Solo un ADMIN puede editar sedes de su empresa.",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.location.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Sede no encontrada." },
        { status: 404 }
      );
    }

    if (existing.companyId !== companyId) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. No puedes modificar una sede de otra empresa.",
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

    const parsed = LocationUpdateSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Datos inválidos para actualizar la sede.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const { name, costCenterCode, isActive } = parsed.data;

    // Regla de negocio: no desactivar la última sede activa de la empresa
    if (isActive === false && existing.isActive) {
      const activeCount = await prisma.location.count({
        where: { companyId, isActive: true },
      });
      if (activeCount <= 1) {
        return NextResponse.json(
          {
            success: false,
            error: "No puedes desactivar la última sede activa de tu empresa.",
          },
          { status: 400 }
        );
      }
    }

    // Verificar unicidad dentro de la misma empresa si cambia nombre o código
    if (name !== undefined || costCenterCode !== undefined) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (name !== undefined) {
        orConditions.push({ name: { equals: name, mode: "insensitive" } });
      }
      if (costCenterCode !== undefined) {
        orConditions.push({
          costCenterCode: { equals: costCenterCode, mode: "insensitive" },
        });
      }

      const duplicate = await prisma.location.findFirst({
        where: {
          companyId,
          id: { not: id },
          OR: orConditions,
        },
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            error: "Ya existe otra sede con ese nombre o código de centro de costos en tu empresa.",
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.location.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(costCenterCode !== undefined ? { costCenterCode } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      },
    });

    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    console.error("Error in PATCH /api/locations/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Error al actualizar la sede." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
          error: "Acceso denegado. Solo un ADMIN puede eliminar sedes de su empresa.",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.location.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            employees: true,
            workLogs: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Sede no encontrada." },
        { status: 404 }
      );
    }

    if (existing.companyId !== companyId) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. No puedes eliminar una sede de otra empresa.",
        },
        { status: 403 }
      );
    }

    // Regla de negocio: bloquear eliminación si tiene empleados o turnos asociados (409)
    if (existing._count.employees > 0 || existing._count.workLogs > 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No se puede eliminar una sede con empleados o turnos. Desactívala en su lugar.",
        },
        { status: 409 }
      );
    }

    // Regla de negocio: no eliminar la última sede activa de la empresa
    if (existing.isActive) {
      const activeCount = await prisma.location.count({
        where: { companyId, isActive: true },
      });
      if (activeCount <= 1) {
        return NextResponse.json(
          {
            success: false,
            error: "No puedes eliminar la última sede activa de tu empresa.",
          },
          { status: 400 }
        );
      }
    }

    await prisma.location.delete({ where: { id } });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error in DELETE /api/locations/[id]:", error);
    return NextResponse.json(
      { success: false, error: "Error al eliminar la sede." },
      { status: 500 }
    );
  }
}
