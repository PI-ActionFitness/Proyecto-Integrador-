import { NextRequest, type NextFetchEvent } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import proxy from "@/proxy";

async function visit(path: string): Promise<Response | null | undefined | void> {
  const request = new NextRequest(`http://localhost:3000${path}`);
  return proxy(request as Parameters<typeof proxy>[0], {} as NextFetchEvent);
}

describe("proxy sin sesión", () => {
  beforeAll(() => vi.stubEnv("NEXTAUTH_SECRET", "secreto-de-prueba"));

  it("deja ver el registro de gimnasios", async () => {
    expect((await visit("/registrar-gimnasio"))?.headers.get("location")).toBeNull();
  });

  it.each(["/registrar-gimnasio/otra", "/admin"])("protege %s", async (path) => {
    expect((await visit(path))?.headers.get("location")).toContain("/login");
  });
});
