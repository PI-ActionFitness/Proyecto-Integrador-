import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const databaseUrl = process.env.DATABASE_URL;
let runtimeDatabaseUrl: string | undefined;

if (databaseUrl) {
  try {
    const url = new URL(databaseUrl);
    if (url.hostname.includes("pooler")) {
      url.searchParams.set("pgbouncer", "true");
    }
    runtimeDatabaseUrl = url.toString();
  } catch {
    runtimeDatabaseUrl = databaseUrl;
  }
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeDatabaseUrl
      ? { datasources: { db: { url: runtimeDatabaseUrl } } }
      : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

// En entornos serverless (Vercel), reutilizar el cliente en el contenedor para evitar saturar el pool de conexiones
globalForPrisma.prisma = prisma;
