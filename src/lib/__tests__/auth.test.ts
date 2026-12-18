import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import type { JWT } from "next-auth/jwt";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REVALIDATE_INTERVAL_MS, SESSION_MAX_AGE_SECONDS } from "@/lib/auth-revalidation";

const asMock = (fn: unknown): Mock => fn as Mock;

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { count: vi.fn(), findUnique: vi.fn(), update: vi.fn(), upsert: vi.fn(), create: vi.fn() },
    employee: { findFirst: vi.fn(), create: vi.fn() },
  },
}));

type Authorize = (credentials: Record<string, string>) => Promise<unknown>;
const provider = authOptions.providers[0] as unknown as { options: { authorize: Authorize } };
const authorize = provider.options.authorize;

type JwtCallback = (params: { token: JWT; user?: unknown }) => Promise<JWT>;
const jwtCallback = authOptions.callbacks!.jwt as unknown as JwtCallback;

const NOW = new Date("2026-12-18T15:00:00.000Z").getTime();

function staleToken(overrides: Partial<JWT> = {}): JWT {
  return {
    id: "u-1",
    role: "ADMIN",
    employeeId: null,
    checkedAt: NOW - REVALIDATE_INTERVAL_MS - 1,
    ...overrides,
  } as JWT;
}

describe("E1.1 — sin autoseed ni PIN por defecto", () => {
  beforeEach(() => vi.clearAllMocks());

  it("con la tabla de usuarios vacía no crea cuentas al intentar entrar", async () => {
    asMock(prisma.user.count).mockResolvedValue(0);
    asMock(prisma.user.findUnique).mockResolvedValue(null);

    await expect(authorize({ email: "admin@actionfitness.com", password: "admin123" })).rejects.toThrow();
    expect(prisma.user.upsert).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.employee.create).not.toHaveBeenCalled();
  });

  it("un administrador sin PIN configurado no entra y no se le asigna uno", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      id: "u-1",
      email: "admin@actionfitness.com",
      password: await bcrypt.hash("clave-segura", 4),
      securityPin: null,
      role: "ADMIN",
      status: "ACTIVE",
      employeeId: null,
      employee: null,
    });

    await expect(
      authorize({ email: "admin@actionfitness.com", password: "clave-segura", pin: "2828" }),
    ).rejects.toThrow(/código de seguridad configurado/);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe("E1.2 — la sesión se revalida contra la base", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it("la sesión dura como máximo 12 horas", () => {
    expect(SESSION_MAX_AGE_SECONDS).toBeLessThanOrEqual(12 * 60 * 60);
    expect(authOptions.session?.maxAge).toBe(SESSION_MAX_AGE_SECONDS);
  });

  it("no consulta la base si la última verificación es reciente", async () => {
    const token = staleToken({ checkedAt: NOW - 1000 });
    await expect(jwtCallback({ token })).resolves.toBe(token);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("invalida la sesión de un usuario desactivado", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      role: "EMPLOYEE", status: "INACTIVE", employeeId: "e-1", employee: { isActive: true },
    });
    await expect(jwtCallback({ token: staleToken({ role: "EMPLOYEE" }) })).rejects.toThrow();
  });

  it("invalida la sesión si el empleado vinculado está inactivo", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      role: "EMPLOYEE", status: "ACTIVE", employeeId: "e-1", employee: { isActive: false },
    });
    await expect(jwtCallback({ token: staleToken({ role: "EMPLOYEE" }) })).rejects.toThrow();
  });

  it("invalida la sesión si el usuario ya no existe", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue(null);
    await expect(jwtCallback({ token: staleToken() })).rejects.toThrow();
  });

  it("actualiza el rol si cambió en la base y renueva la marca de verificación", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      role: "EMPLOYEE", status: "ACTIVE", employeeId: "e-9", employee: { isActive: true },
    });
    const token = await jwtCallback({ token: staleToken({ role: "ADMIN" }) });
    expect(token.role).toBe("EMPLOYEE");
    expect(token.employeeId).toBe("e-9");
    expect(token.checkedAt).toBe(NOW);
  });

  it("un token antiguo sin marca de verificación se revalida", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      role: "ADMIN", status: "ACTIVE", employeeId: null, employee: null,
    });
    const token = await jwtCallback({ token: staleToken({ checkedAt: undefined }) });
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
    expect(token.checkedAt).toBe(NOW);
  });
});

describe("E1.3 — cambio de contraseña obligatorio en la sesión", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  it("authorize devuelve el flag del usuario", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      id: "u-2",
      email: "coach@actionfitness.com",
      password: await bcrypt.hash("1127595941", 4),
      securityPin: null,
      role: "EMPLOYEE",
      status: "ACTIVE",
      mustChangePassword: true,
      employeeId: "e-1",
      employee: { name: "Coach", isActive: true },
    });
    const user = (await authorize({ email: "coach@actionfitness.com", password: "1127595941" })) as {
      mustChangePassword: boolean;
    };
    expect(user.mustChangePassword).toBe(true);
  });

  it("el token copia el flag al iniciar sesión", async () => {
    const token = await jwtCallback({
      token: {} as JWT,
      user: { id: "u-2", role: "EMPLOYEE", employeeId: "e-1", mustChangePassword: true },
    });
    expect(token.mustChangePassword).toBe(true);
  });

  it("update() fuerza la relectura aunque la verificación sea reciente y limpia el flag", async () => {
    asMock(prisma.user.findUnique).mockResolvedValue({
      role: "EMPLOYEE", status: "ACTIVE", employeeId: "e-1", mustChangePassword: false, employee: { isActive: true },
    });
    const token = await (authOptions.callbacks!.jwt as unknown as (p: { token: JWT; trigger?: string }) => Promise<JWT>)({
      token: staleToken({ checkedAt: NOW - 1000, mustChangePassword: true }),
      trigger: "update",
    });
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
    expect(token.mustChangePassword).toBe(false);
  });
});
