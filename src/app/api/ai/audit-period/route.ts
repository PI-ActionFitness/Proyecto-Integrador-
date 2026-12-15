import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { auditPayrollPeriod } from "@/infrastructure/ai/auditPayroll";
import { checkAuditPeriodRateLimit } from "@/infrastructure/ai/rateLimit";
import { AI_TIMEOUT_ERROR_MESSAGE, AITimeoutError } from "@/infrastructure/ai/client";

const AuditPeriodRequestSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  period: z.enum(["Q1", "Q2", "ALL"]).default("Q1"),
  companyId: z.string().optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "No autorizado. Inicia sesión." },
        { status: 401 }
      );
    }

    // Restricción multi-tenant: solo ADMIN puede auditar la nómina de su propia empresa
    const userRole = String(session.user.role);
    if (userRole !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Acceso denegado. Solo un ADMIN puede auditar la nómina de su propia empresa.",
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

    const sessionCompanyId =
      (session.user as { companyId?: string | null }).companyId?.trim() || "default";
    const requestedCompanyId = parsed.data.companyId?.trim();

    if (requestedCompanyId && requestedCompanyId !== sessionCompanyId) {
      return NextResponse.json(
        {
          success: false,
          error: "Acceso denegado. No puedes auditar la nómina de otra empresa.",
        },
        { status: 403 }
      );
    }

    // Rate limiting: máximo 5 llamadas por hora por companyId
    const rateLimit = checkAuditPeriodRateLimit(sessionCompanyId);
    if (!rateLimit.allowed) {
      const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSec / 60));
      return NextResponse.json(
        {
          success: false,
          error: `Has alcanzado el límite de 5 auditorías IA por hora para tu empresa. Intenta nuevamente en ${minutes} minuto(s).`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSec),
          },
        }
      );
    }

    const result = await auditPayrollPeriod(
      sessionCompanyId,
      parsed.data.year,
      parsed.data.month,
      parsed.data.period
    );

    return NextResponse.json(
      {
        success: true,
        data: result.alerts,
        source: result.source,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in POST /api/ai/audit-period:", error);

    if (error instanceof AITimeoutError) {
      return NextResponse.json(
        {
          success: false,
          error: AI_TIMEOUT_ERROR_MESSAGE,
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "No se pudo completar la auditoría de nómina con IA. Intenta nuevamente.",
      },
      { status: 500 }
    );
  }
}
