import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { auditPayrollPeriod } from "@/infrastructure/ai/auditPayroll";

const AuditPeriodRequestSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  period: z.enum(["Q1", "Q2", "ALL"]).default("Q1"),
  companyId: z.string().optional().nullable(),
});

const ALLOWED_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "No autorizado. Inicia sesión." },
        { status: 401 }
      );
    }

    if (!ALLOWED_ROLES.has(String(session.user.role))) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. Solo ADMIN o SUPER_ADMIN pueden auditar la nómina.",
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

    const parsed = AuditPeriodRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Parámetros de auditoría inválidos.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const alerts = await auditPayrollPeriod(
      parsed.data.companyId ?? null,
      parsed.data.year,
      parsed.data.month,
      parsed.data.period
    );

    return NextResponse.json(
      {
        success: true,
        data: alerts,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in POST /api/ai/audit-period:", error);
    return NextResponse.json(
      {
        success: false,
        error: "No se pudo completar la auditoría de nómina con IA. Intenta nuevamente.",
      },
      { status: 500 }
    );
  }
}
