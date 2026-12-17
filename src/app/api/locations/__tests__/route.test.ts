import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "../route";
import { PATCH, DELETE } from "../[id]/route";

const {
  getServerSessionMock,
  findManyMock,
  findFirstMock,
  findUniqueMock,
  createMock,
  updateMock,
  deleteMock,
  countMock,
} = vi.hoisted(() => ({
  getServerSessionMock: vi.fn(),
  findManyMock: vi.fn(),
  findFirstMock: vi.fn(),
  findUniqueMock: vi.fn(),
  createMock: vi.fn(),
  updateMock: vi.fn(),
  deleteMock: vi.fn(),
  countMock: vi.fn(),
}));

vi.mock("next-auth/next", () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock("@/lib/auth", () => ({
  authOptions: {},
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    location: {
      findMany: findManyMock,
      findFirst: findFirstMock,
      findUnique: findUniqueMock,
      create: createMock,
      update: updateMock,
      delete: deleteMock,
      count: countMock,
    },
  },
}));

function makeJsonReq(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("API Gestión de Sedes (/api/locations y /api/locations/[id])", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/locations: crea una sede válida (201)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findFirstMock.mockResolvedValueOnce(null);
    createMock.mockResolvedValueOnce({
      id: "loc-new",
      companyId: "comp-1",
      name: "Sede Norte",
      costCenterCode: "081",
      isActive: true,
    });

    const res = await POST(
      makeJsonReq("http://localhost:3000/api/locations", "POST", {
        name: "Sede Norte",
        costCenterCode: "081",
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.name).toBe("Sede Norte");
    expect(json.data.companyId).toBe("comp-1");
  });

  it("POST /api/locations: rechaza sede duplicada en la misma empresa (409)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findFirstMock.mockResolvedValueOnce({
      id: "loc-existing",
      companyId: "comp-1",
      name: "CC Viva",
      costCenterCode: "046",
    });

    const res = await POST(
      makeJsonReq("http://localhost:3000/api/locations", "POST", {
        name: "CC Viva",
        costCenterCode: "046",
      })
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("PATCH /api/locations/[id]: bloquea editar sede de otra empresa (403)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-other",
      companyId: "comp-2",
      name: "Sede Ajena",
      costCenterCode: "999",
      isActive: true,
    });

    const res = await PATCH(
      makeJsonReq("http://localhost:3000/api/locations/loc-other", "PATCH", {
        name: "Intento Hack",
      }),
      { params: Promise.resolve({ id: "loc-other" }) }
    );

    expect(res.status).toBe(403);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("PATCH /api/locations/[id]: bloquea desactivar la última sede activa de la empresa (400)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-only",
      companyId: "comp-1",
      name: "Única Sede",
      costCenterCode: "001",
      isActive: true,
    });
    countMock.mockResolvedValueOnce(1);

    const res = await PATCH(
      makeJsonReq("http://localhost:3000/api/locations/loc-only", "PATCH", {
        isActive: false,
      }),
      { params: Promise.resolve({ id: "loc-only" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/última sede activa/i);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("DELETE /api/locations/[id]: bloquea con 409 si tiene empleados o turnos asociados", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-busy",
      companyId: "comp-1",
      name: "CC Viva",
      costCenterCode: "046",
      isActive: true,
      _count: { employees: 3, workLogs: 0 },
    });

    const res = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-busy", "DELETE"),
      { params: Promise.resolve({ id: "loc-busy" }) }
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error).toMatch(/desactívala/i);
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("DELETE /api/locations/[id]: elimina sede vacía cuando existe al menos otra activa (200)", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-empty",
      companyId: "comp-1",
      name: "Sede Temporal",
      costCenterCode: "099",
      isActive: true,
      _count: { employees: 0, workLogs: 0 },
    });
    countMock.mockResolvedValueOnce(2);
    deleteMock.mockResolvedValueOnce({ id: "loc-empty" });

    const res = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-empty", "DELETE"),
      { params: Promise.resolve({ id: "loc-empty" }) }
    );

    expect(res.status).toBe(200);
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: "loc-empty" } });
  });

  it("GET /api/locations: devuelve 403 si falta companyId o si es SUPER_ADMIN", async () => {
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-super", role: "SUPER_ADMIN", companyId: "comp-1" },
    });
    const superRes = await GET(new Request("http://localhost:3000/api/locations"));
    expect(superRes.status).toBe(403);

    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: null },
    });
    const noCompRes = await GET(new Request("http://localhost:3000/api/locations"));
    expect(noCompRes.status).toBe(403);
  });

  it("DELETE /api/locations/[id]: devuelve 409 con WorkLog asociados, 400 si es la última sede activa y 403 si es de otra empresa", async () => {
    // 1. Con WorkLog asociados (0 empleados, 2 turnos) -> 409
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-logs",
      companyId: "comp-1",
      name: "Sede Histórica",
      costCenterCode: "044",
      isActive: true,
      _count: { employees: 0, workLogs: 2 },
    });
    const logsRes = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-logs", "DELETE"),
      { params: Promise.resolve({ id: "loc-logs" }) }
    );
    expect(logsRes.status).toBe(409);

    // 2. Vacía pero última sede activa -> 400
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-last",
      companyId: "comp-1",
      name: "Única Sede",
      costCenterCode: "001",
      isActive: true,
      _count: { employees: 0, workLogs: 0 },
    });
    countMock.mockResolvedValueOnce(1);
    const lastRes = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-last", "DELETE"),
      { params: Promise.resolve({ id: "loc-last" }) }
    );
    expect(lastRes.status).toBe(400);

    // 3. Sede de otra empresa -> 403
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findUniqueMock.mockResolvedValueOnce({
      id: "loc-foreign",
      companyId: "comp-2",
      name: "Sede Ajena",
      costCenterCode: "777",
      isActive: true,
      _count: { employees: 0, workLogs: 0 },
    });
    const foreignRes = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-foreign", "DELETE"),
      { params: Promise.resolve({ id: "loc-foreign" }) }
    );
    expect(foreignRes.status).toBe(403);
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("POST /api/locations: acepta costCenterCode numérico y devuelve 409 descriptivo si existe inactiva", async () => {
    // 1. costCenterCode enviado como número -> normalizado a string
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findFirstMock.mockResolvedValueOnce(null);
    createMock.mockResolvedValueOnce({
      id: "loc-num",
      companyId: "comp-1",
      name: "Sede Numerica",
      costCenterCode: "85",
      isActive: true,
    });

    const numRes = await POST(
      makeJsonReq("http://localhost:3000/api/locations", "POST", {
        name: "Sede Numerica",
        costCenterCode: 85,
      })
    );
    expect(numRes.status).toBe(201);
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ costCenterCode: "85" }),
      })
    );

    // 2. Duplicado contra una sede inactiva -> 409 con mensaje real indicando (actualmente inactiva)
    getServerSessionMock.mockResolvedValueOnce({
      user: { id: "u-admin", role: "ADMIN", companyId: "comp-1" },
    });
    findFirstMock.mockResolvedValueOnce({
      id: "loc-inactive-085",
      companyId: "comp-1",
      name: "Sede Antigua",
      costCenterCode: "085",
      isActive: false,
    });

    const dupRes = await POST(
      makeJsonReq("http://localhost:3000/api/locations", "POST", {
        name: "sede riwi",
        costCenterCode: "085",
      })
    );
    expect(dupRes.status).toBe(409);
    const dupJson = await dupRes.json();
    expect(dupJson.error).toContain("085");
    expect(dupJson.error).toContain("actualmente inactiva");
  });

  it("POST / PATCH / DELETE: bloquean a SUPER_ADMIN con 403", async () => {
    getServerSessionMock.mockResolvedValue({
      user: { id: "u-super", role: "SUPER_ADMIN", companyId: "comp-1" },
    });

    const postRes = await POST(
      makeJsonReq("http://localhost:3000/api/locations", "POST", {
        name: "Sede Super",
        costCenterCode: "111",
      })
    );
    expect(postRes.status).toBe(403);

    const patchRes = await PATCH(
      makeJsonReq("http://localhost:3000/api/locations/loc-1", "PATCH", { name: "X" }),
      { params: Promise.resolve({ id: "loc-1" }) }
    );
    expect(patchRes.status).toBe(403);

    const delRes = await DELETE(
      makeJsonReq("http://localhost:3000/api/locations/loc-1", "DELETE"),
      { params: Promise.resolve({ id: "loc-1" }) }
    );
    expect(delRes.status).toBe(403);
  });
});
