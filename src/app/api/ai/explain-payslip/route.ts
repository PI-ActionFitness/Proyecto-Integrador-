import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { explainPayslip } from "@/infrastructure/ai/explainPayslip";

const ExplainPayslipRequestSchema = z.object({
  employeeId: z.string().min(1, "El ID del colaborador es obligatorio."),
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  period: z.enum(["Q1", "Q2", "ALL"]).default("Q1"),
});

const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);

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
    const isPrivileged = ADMIN_ROLES.has(userRole);

    // Control de acceso estricto: un EMPLOYEE solo puede explicar su propio desprendible
    if (!isPrivileged) {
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
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in POST /api/ai/explain-payslip:", error);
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
