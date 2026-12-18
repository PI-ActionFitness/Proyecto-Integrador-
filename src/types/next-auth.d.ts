import { DefaultSession, DefaultUser } from "next-auth";
import { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: "ADMIN" | "EMPLOYEE" | "SUPER_ADMIN";
      employeeId?: string | null;
      companyId?: string | null;
    mustChangePassword?: boolean;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id: string;
    email: string;
    role: "ADMIN" | "EMPLOYEE" | "SUPER_ADMIN";
    employeeId?: string | null;
    companyId?: string | null;
    mustChangePassword?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    role: "ADMIN" | "EMPLOYEE" | "SUPER_ADMIN";
    employeeId?: string | null;
    companyId?: string | null;
    mustChangePassword?: boolean;
    // Última verificación del usuario en la base (ms); ver auth-revalidation.ts
    checkedAt?: number;
  }
}
