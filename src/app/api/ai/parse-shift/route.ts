import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import {
  MAX_AI_SHIFT_TEXT_LENGTH,
  parseShiftFromText,
} from "@/infrastructure/ai/parseShift";

const ParseShiftRequestSchema = z.object({
  text: z
    .string({ message: "El campo 'text' debe ser una cadena de texto." })
    .trim()
    .min(1, "Describe el turno antes de interpretarlo.")
    .max(
      MAX_AI_SHIFT_TEXT_LENGTH,
      `El texto no puede superar los ${MAX_AI_SHIFT_TEXT_LENGTH} caracteres.`
    ),
});

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "No autorizado. Inicia sesión para usar el asistente de IA." },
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

    const parsedBody = ParseShiftRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      const firstIssue = parsedBody.error.issues[0]?.message || "Datos de entrada inválidos.";
      return NextResponse.json(
        { success: false, error: firstIssue },
        { status: 400 }
      );
    }

    const parsedShift = await parseShiftFromText(parsedBody.data.text);

    return NextResponse.json(
      {
        success: true,
        data: parsedShift,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error in POST /api/ai/parse-shift:", error);
    return NextResponse.json(
      {
        success: false,
        error: "No se pudo interpretar el turno en este momento. Intenta de nuevo o ingrésalo manualmente.",
      },
      { status: 500 }
    );
  }
}
