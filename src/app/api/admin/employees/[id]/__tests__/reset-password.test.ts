import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import bcrypt from "bcryptjs";
import { PATCH } from "../route";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

const asMock = (fn: unknown): Mock => fn as Mock;

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    employee: { findUnique: vi.fn() },
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));

const params = { params: Promise.resolve({ id: "emp-1" }) };
const reset = () =>
  PATCH(new Request("http://localhost/api/admin/employees/emp-1", { method: "PATCH", body: JSON.stringify({ resetPassword: true }) }), params);

describe("Reinicio de contraseña (E1.3 / C6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    asMock(getServerSession).mockResolvedValue({ user: { id: "admin", email: "admin@actionfitness.com", role: "ADMIN" } });
  });

  it("deja la cédula como temporal, obliga a cambiarla y audita", async () => {
    asMock(prisma.employee.findUnique).mockResolvedValue({ id: "emp-1", documentNumber: "1127595941", user: { id: "u-1" } });

    const res = await reset();
    expect(res.status).toBe(200);
    const { where, data } = asMock(prisma.user.update).mock.calls[0][0] as {
      where: { id: string };
      data: { password: string; mustChangePassword: boolean };
    };
    expect(where.id).toBe("u-1");
    expect(data.mustChangePassword).toBe(true);
    expect(await bcrypt.compare("1127595941", data.password)).toBe(true);
    expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "RESET_PASSWORD", resource: "User:u-1" }));
  });

  it("sin usuario vinculado no busca por coincidencia de correo", async () => {
    asMock(prisma.employee.findUnique).mockResolvedValue({ id: "emp-1", documentNumber: "1127595941", user: null });

    const res = await reset();
    expect(res.status).toBe(404);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
