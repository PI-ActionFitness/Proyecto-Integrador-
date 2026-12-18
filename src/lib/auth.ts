import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  checkAccount,
  needsRevalidation,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth-revalidation";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credenciales",
      credentials: {
        email: { label: "Correo o Cédula", type: "text", placeholder: "correo@actionfitness.com o Cédula" },
        password: { label: "Contraseña", type: "password" },
        pin: { label: "Código de Seguridad (PIN)", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Por favor ingresa tu correo o cédula y contraseña");
        }

        const identifier = String(credentials.email).trim();
        const pin = credentials.pin ? String(credentials.pin).trim() : "";

        let user = null;

        // Búsqueda inteligente:
        // Si contiene '@', se busca por correo electrónico
        // Si no contiene '@' (número de cédula), se busca por documentNumber en Employee
        if (identifier.includes("@")) {
          user = await prisma.user.findUnique({
            where: { email: identifier.toLowerCase() },
            include: { employee: true },
          });
        } else {
          const employee = await prisma.employee.findFirst({
            where: { documentNumber: identifier },
            include: { user: true },
          });

          if (employee && employee.user) {
            user = await prisma.user.findUnique({
              where: { id: employee.user.id },
              include: { employee: true },
            });
          }
        }

        if (!user) {
          throw new Error("Credenciales inválidas. Usuario no encontrado");
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
        if (!isPasswordValid) {
          throw new Error("Contraseña incorrecta");
        }

        // BLOQUEO DE CUENTAS PENDIENTES DE APROBACIÓN GERENCIAL
        if (user.status === "PENDING") {
          throw new Error("Tu cuenta está en revisión por la Gerencia");
        }

        // BLOQUEO DE CUENTAS DESACTIVADAS POR LA GERENCIA
        if (user.status === "INACTIVE" || (user.employee && !user.employee.isActive)) {
          throw new Error("Tu cuenta ha sido desactivada por la Gerencia");
        }

        // VALIDACIÓN DE PIN EXCLUSIVO PARA ROL ADMIN
        if (user.role === "ADMIN") {
          if (!pin) {
            throw new Error("Código de Seguridad (PIN) requerido para Administrador");
          }

          // Sin PIN configurado no hay acceso: nunca se asigna uno por defecto (C1).
          if (!user.securityPin) {
            throw new Error("Tu cuenta de administrador no tiene código de seguridad configurado. Contacta al soporte técnico");
          }

          const isPinValid = await bcrypt.compare(pin, user.securityPin);
          if (!isPinValid) {
            throw new Error("PIN de seguridad incorrecto");
          }
        }
        // Si el usuario es EMPLOYEE, ignora el PIN.

        return {
          id: user.id,
          email: user.email,
          name: user.employee?.name || (user.role === "ADMIN" ? "Gerente General" : user.email),
          role: user.role as "ADMIN" | "EMPLOYEE",
          employeeId: user.employeeId,
          companyId: (user as { companyId?: string | null }).companyId ?? "default",
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.employeeId = user.employeeId;
        token.companyId = user.companyId ?? "default";
        token.mustChangePassword = Boolean(user.mustChangePassword);
        token.checkedAt = Date.now();
        return token;
      }

      // Revalidación periódica (C2): un error aquí hace que NextAuth borre la cookie de sesión.
      const now = Date.now();
      // update() del cliente (p. ej. tras cambiar la contraseña) fuerza la relectura.
      if (trigger !== "update" && !needsRevalidation(token.checkedAt, now)) return token;

      const account = await prisma.user.findUnique({
        where: { id: token.id },
        select: {
          role: true,
          status: true,
          employeeId: true,
          mustChangePassword: true,
          employee: { select: { isActive: true } },
        },
      });
      const check = checkAccount(account);
      if (!check.ok) {
        throw new Error(`Sesión revocada: ${check.reason}`);
      }
      token.role = check.role;
      token.employeeId = check.employeeId;
      token.mustChangePassword = check.mustChangePassword;
      token.checkedAt = now;
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "ADMIN" | "EMPLOYEE";
        session.user.employeeId = token.employeeId as string | null;
        session.user.companyId = (token.companyId as string | null | undefined) ?? "default";
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
