import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { explainPayslip } from "@/infrastructure/ai/explainPayslip";
import { checkExplainPayslipRateLimit } from "@/infrastructure/ai/rateLimit";
import { AI_TIMEOUT_ERROR_MESSAGE, AITimeoutError } from "@/infrastructure/ai/client";

const ExplainPayslipRequestSchema = z.object({
  employeeId: z.string().min(1, "El ID del colaborador es obligatorio."),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  period: z.enum(["Q1", "Q2", "ALL"]).default("Q1"),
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Cuerpo JSON inválido." },
        { status: 400 }
      );
    }

    const parsed = ExplainPayslipRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Parámetros inválidos.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const userRole = String(session.user.role);
    const isAdmin = userRole === "ADMIN";

    // Control de acceso estricto: EMPLOYEE solo su propio employeeId; ADMIN su empresa
    if (!isAdmin) {
      if (!session.user.employeeId || session.user.employeeId !== parsed.data.employeeId) {
        return NextResponse.json(
          {
            success: false,
            error: "Acceso denegado. Solo puedes consultar la explicación de tu propio desprendible.",
          },
          { status: 403 }
        );
      }
    }

    // Rate limiting: máximo 3 llamadas por día por employeeId
    const rateLimit = checkExplainPayslipRateLimit(parsed.data.employeeId);
    if (!rateLimit.allowed) {
      const hours = Math.max(1, Math.ceil(rateLimit.retryAfterSec / 3600));
      return NextResponse.json(
        {
          success: false,
          error: `Has alcanzado el límite de 3 explicaciones de desprendible por día. Intenta nuevamente en ${hours} hora(s).`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSec),
          },
        }
      );
    }

    const result = await explainPayslip(
      parsed.data.employeeId,
      parsed.data.year,
      parsed.data.month,
      parsed.data.period
    );

    return NextResponse.json(
      {
        success: true,
        data: result,
        source: result.source,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in POST /api/ai/explain-payslip:", error);

    if (error instanceof AITimeoutError) {
      return NextResponse.json(
        {
          success: false,
          error: AI_TIMEOUT_ERROR_MESSAGE,
        },
        { status: 504 }
      );
    }

    const isNotFound =
      error instanceof Error && error.message.toLowerCase().includes("no encontrado");

    return NextResponse.json(
      {
        success: false,
        error: isNotFound
          ? "Colaborador no encontrado."
          : "No se pudo generar la explicación del desprendible. Intenta nuevamente.",
      },
      { status: isNotFound ? 404 : 500 }
    );
  }
}
