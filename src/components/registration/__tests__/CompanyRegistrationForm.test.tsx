// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompanyRegistrationForm } from "@/components/registration";
import type { RegistrationResult } from "@/lib/company-registration";

const registerCompany = vi.hoisted(() => vi.fn<() => Promise<RegistrationResult>>());
vi.mock("@/lib/company-registration", async (original) => ({
  ...(await original<typeof import("@/lib/company-registration")>()),
  registerCompany,
}));

const FIELDS: Record<string, string> = {
  "Razón social": "Gimnasio Ejemplo S.A.S.",
  NIT: "900123456-8",
  "Correo del administrador": "dueno@ejemplo.co",
  Contraseña: "ClaveSegura2026",
  "Nombre de la sede": "Sede Norte",
  "Centro de costo": "001",
};

function fill(overrides: Record<string, string> = {}) {
  for (const [label, value] of Object.entries({ ...FIELDS, ...overrides })) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Registrar mi gimnasio" }));

describe("CompanyRegistrationForm", () => {
  afterEach(() => {
    cleanup();
    registerCompany.mockReset();
  });

  it("sin backend configurado avisa y no muestra campos", () => {
    render(<CompanyRegistrationForm apiUrl={undefined} />);
    expect(screen.getByText("El registro de gimnasios todavía no está disponible.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("avisa antes de pedir datos que el acceso llega después", () => {
    render(<CompanyRegistrationForm apiUrl="http://localhost:3001" />);
    expect(screen.getByText(/todavía no podrás iniciar sesión/i)).toBeInTheDocument();
  });

  it("señala el dígito de verificación equivocado y no envía", async () => {
    render(<CompanyRegistrationForm apiUrl="http://localhost:3001" />);
    fill({ NIT: "900123456-7" });
    submit();
    await waitFor(() =>
      expect(screen.getByLabelText("NIT")).toHaveAccessibleDescription(
        expect.stringContaining("El dígito de verificación no coincide con el NIT"),
      ),
    );
    expect(screen.getByLabelText("NIT")).toHaveFocus();
    expect(registerCompany).not.toHaveBeenCalled();
  });

  it("envía una sola vez aunque se haga doble clic", async () => {
    let finish: (result: RegistrationResult) => void = () => {};
    registerCompany.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<CompanyRegistrationForm apiUrl="http://localhost:3001" />);
    fill();
    const button = screen.getByRole("button", { name: "Registrar mi gimnasio" });
    await act(async () => {
      button.click();
      button.click();
    });
    expect(await screen.findByRole("button", { name: "Registrando…" })).toHaveAttribute("aria-disabled", "true");
    expect(registerCompany).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: false, message: "X" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("X");
  });

  it("muestra el error y conserva lo escrito", async () => {
    registerCompany.mockResolvedValue({ ok: false, message: "El NIT ya está registrado" });
    render(<CompanyRegistrationForm apiUrl="http://localhost:3001" />);
    fill();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("El NIT ya está registrado");
    expect(screen.getByLabelText("Razón social")).toHaveValue("Gimnasio Ejemplo S.A.S.");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("ClaveSegura2026");
  });

  it("al terminar dice que el acceso aún no está habilitado", async () => {
    registerCompany.mockResolvedValue({ ok: true, companyName: "Gimnasio Ejemplo S.A.S." });
    const { container } = render(<CompanyRegistrationForm apiUrl="http://localhost:3001" />);
    fill();
    submit();
    const heading = await screen.findByRole("heading", { name: "Tu gimnasio quedó registrado" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(
      screen.getByText("Todavía no puedes iniciar sesión: estamos habilitando el acceso para gimnasios nuevos."),
    ).toBeInTheDocument();
    expect(container.querySelector('a[href="/login"]')).toBeNull();
  });
});
