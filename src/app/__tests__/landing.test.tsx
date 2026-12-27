// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "@/app/page";
import { PAYROLL_CONSTANTS } from "@/lib/constants";

// next/font solo existe dentro del compilador de Next.
vi.mock("next/font/google", () => ({ Archivo: () => ({ variable: "font-archivo" }) }));

describe("Landing", () => {
  beforeEach(() => {
    render(<LandingPage />);
  });
  afterEach(cleanup);

  it("abre con la propuesta de valor", () => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Cada turno, bien pagado.");
    expect(screen.getByText("Turnos y nómina para gimnasios en Colombia.")).toBeInTheDocument();
  });

  it("lleva el registro principal a la empresa", () => {
    const links = screen.getAllByRole("link", { name: "Registrar mi gimnasio" });
    expect(links.length).toBeGreaterThanOrEqual(2);
    links.forEach((link) => expect(link).toHaveAttribute("href", "/registrar-gimnasio"));
  });

  it.each([
    ["6:00 a. m.", "Empieza el turno"],
    ["7:00 p. m.", "Entra el recargo nocturno"],
    ["Día 15", "Cierra la quincena"],
  ])("cuenta el momento %s: %s", (moment, name) => {
    const card = screen.getByRole("heading", { name }).closest("li");
    expect(card).toHaveTextContent(moment);
  });

  // El momento de las 7:00 p. m. debe coincidir con la regla de cálculo.
  it("anuncia el recargo a la hora en que la app lo calcula", () => {
    expect(PAYROLL_CONSTANTS.NIGHT_SHIFT_START_HOUR).toBe(19);
  });

  it.each([
    ["Funciones", "#funciones"],
    ["Planes", "#planes"],
    ["Registrar mi gimnasio", "/registrar-gimnasio"],
    ["Iniciar sesión", "/login"],
    ["Crear cuenta de colaborador", "/register"],
  ])("el pie enlaza %s", (name, href) => {
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("describe la foto principal una sola vez", () => {
    expect(screen.getAllByRole("img", { name: "Coach corrige la postura de una persona durante el entrenamiento" })).toHaveLength(1);
  });

  it("muestra tres planes sin precios inventados", () => {
    ["Una sede", "De 2 a 5", "6 o más"].forEach((name) =>
      expect(screen.getByRole("heading", { name })).toBeInTheDocument(),
    );
    expect(screen.getAllByText("Precio por definir")).toHaveLength(3);
  });

  it("los enlaces internos tienen destino", () => {
    const anchors = document.querySelectorAll('a[href^="#"]');
    expect(anchors.length).toBeGreaterThan(0);
    anchors.forEach((a) => expect(document.querySelector(a.getAttribute("href") ?? "")).not.toBeNull());
  });

  it("conserva el acceso de colaboradores", () => {
    expect(screen.getByRole("link", { name: "Crear cuenta de colaborador" })).toHaveAttribute("href", "/register");
  });

  // La app no aprueba horas extra, no separa la nómina por sede ni aísla gimnasios.
  it("no promete lo que la app no hace", () => {
    expect(document.body).not.toHaveTextContent(/aprobación|aprueba|nómina separada|solo sus datos|nadie modifica/i);
  });
});
