// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act, cleanup } from "@testing-library/react";
import { useAdminConsolidated } from "@/hooks/useAdminConsolidated";

// Referencias estables: el hook las usa como dependencias de efectos.
const { sessionValue, routerValue, toastValue } = vi.hoisted(() => ({
  sessionValue: { status: "authenticated", data: { user: { role: "ADMIN", email: "a@b.c" } } },
  routerValue: { push: () => {} },
  toastValue: { success: () => {}, error: () => {} },
}));
vi.mock("next-auth/react", () => ({ useSession: () => sessionValue }));
vi.mock("next/navigation", () => ({ useRouter: () => routerValue }));
vi.mock("@/components/ToastProvider", () => ({ useToast: () => toastValue }));

const row = { employee: { id: "e1", name: "Ana", documentNumber: "1", role: "COACH", baseSalary: 1_500_000 }, metrics: {}, workLogs: [] };

type ConsolidatedReply = () => Promise<unknown>;
let consolidated: ConsolidatedReply;

const jsonRes = (body: unknown, ok = true, status = 200) =>
  Promise.resolve({ ok, status, json: () => Promise.resolve(body) });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.startsWith("/api/admin/consolidated")) return consolidated();
      if (url.startsWith("/api/admin/pending-users")) return jsonRes({ count: 0 });
      if (url.startsWith("/api/locations")) return jsonRes([]);
      return jsonRes({ status: "ABIERTA" });
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useAdminConsolidated error path", () => {
  it("uses json.error on non-ok response and keeps previous data", async () => {
    consolidated = () => jsonRes({ consolidated: [row] });
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    consolidated = () => jsonRes({ error: "Parámetros inválidos" }, false, 400);
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.error).toBe("Parámetros inválidos"));
    expect(result.current.data).toHaveLength(1);
  });

  it("sets error on network rejection", async () => {
    consolidated = () => Promise.reject(new Error("Sin conexión"));
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.error).toBe("Sin conexión"));
  });

  it("sets error on 200 with invalid body without clearing data", async () => {
    consolidated = () => jsonRes({ consolidated: [row] });
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    consolidated = () => jsonRes({ unexpected: true });
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.data).toHaveLength(1);
  });

  it("clears error and updates data after a successful retry", async () => {
    consolidated = () => jsonRes({ error: "Falla" }, false, 500);
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.error).toBe("Falla"));
    consolidated = () => jsonRes({ consolidated: [row] });
    await act(async () => result.current.retry());
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.error).toBeNull();
  });
});

describe("useAdminConsolidated summary binding", () => {
  it("is null after a filter change followed by an error", async () => {
    consolidated = () => jsonRes({ consolidated: [row] });
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.summary).not.toBeNull());
    consolidated = () => jsonRes({ error: "Falla" }, false, 500);
    act(() => result.current.setSelectedLocationId("loc-x"));
    await waitFor(() => expect(result.current.error).toBe("Falla"));
    expect(result.current.summary).toBeNull();
  });

  it("is null while the new request is pending", async () => {
    consolidated = () => jsonRes({ consolidated: [row] });
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.summary).not.toBeNull());
    consolidated = () => new Promise(() => {});
    act(() => result.current.setSelectedLocationId("loc-x"));
    await waitFor(() => expect(result.current.loading).toBe(true));
    expect(result.current.summary).toBeNull();
  });

  it("is null on a failed first load", async () => {
    consolidated = () => jsonRes({ error: "Falla" }, false, 500);
    const { result } = renderHook(() => useAdminConsolidated());
    await waitFor(() => expect(result.current.error).toBe("Falla"));
    expect(result.current.summary).toBeNull();
  });
});
