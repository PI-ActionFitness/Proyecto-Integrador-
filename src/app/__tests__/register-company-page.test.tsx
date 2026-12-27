// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RegisterCompanyPage from "@/app/registrar-gimnasio/page";

vi.mock("next/font/google", () => ({ Archivo: () => ({ variable: "font-archivo" }) }));

describe("Registrar gimnasio", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it.each(["", "http://localhost:3001"])("se puede cerrar con apiUrl '%s'", (apiUrl) => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", apiUrl);
    render(<RegisterCompanyPage />);
    expect(screen.getByRole("link", { name: "Cerrar" })).toHaveAttribute("href", "/");
  });
});
