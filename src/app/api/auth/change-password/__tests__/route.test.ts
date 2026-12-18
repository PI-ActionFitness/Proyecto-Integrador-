import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import bcrypt from "bcryptjs";
import { POST } from "../route";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";

const asMock = (fn: unknown): Mock => fn as Mock;

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}));

const req = (body: Record<string, unknown>) =>
  new Request("http://localhost/api/auth/change-password", { method: "POST", body: JSON.stringify(body) });

describe("POST /api/auth/change-password (E1.3)", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    asMock(getServerSession).mockResolvedValue({ user: { id: "u-1" } });
    asMock(prisma.user.findUnique).mockResolvedValue({
      id: "u-1",
      password: await bcrypt.hash("1127595941", 4),
      mustChangePassword: true,
    });
  });

  it("cambia la contraseña y quita la obligación de cambiarla", async () => {
    const res = await POST(req({ currentPassword: "1127595941", newPassword: "NuevaClave2027" }));
    expect(res.status).toBe(200);
    const { data } = asMock(prisma.user.update).mock.calls[0][0] as { data: { mustChangePassword: boolean } };
    expect(data.mustChangePassword).toBe(false);
  });

  it("no acepta repetir la contraseña temporal", async () => {
    const res = await POST(req({ currentPassword: "1127595941", newPassword: "1127595941" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/distinta/);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("valida la entrada con un mensaje legible", async () => {
    const res = await POST(req({ currentPassword: "1127595941", newPassword: "abc" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/al menos 8 caracteres/);
  });
});
