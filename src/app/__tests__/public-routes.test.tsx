// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/shell";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }), signOut: vi.fn() }));

describe("rutas públicas", () => {
  afterEach(cleanup);

  it.each([
    ["/registrar-gimnasio", false],
    ["/admin", true],
  ])("%s muestra barra lateral: %s", (path, hasSidebar) => {
    pathname.current = path;
    render(<AppShell>contenido</AppShell>);
    expect(screen.queryAllByLabelText("Navegación principal")).toHaveLength(hasSidebar ? 1 : 0);
  });
});
