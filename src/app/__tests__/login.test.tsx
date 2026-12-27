// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/login/page";

vi.mock("next/font/google", () => ({ Archivo: () => ({ variable: "font-archivo" }) }));
const auth = vi.hoisted(() => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("next-auth/react", () => auth);
const query = vi.hoisted(() => ({ current: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query.current) }));

function fillAndSubmit(user = "1020304050", password = "Clave12345") {
  fireEvent.change(screen.getByLabelText("Correo o cédula"), { target: { value: user } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
}

describe("Login", () => {
  beforeEach(() => {
    query.current = "";
    auth.signIn.mockReset();
    auth.signOut.mockReset();
  });
  afterEach(cleanup);

  it("se puede cerrar para volver al inicio", () => {
    render(<LoginPage />);
    expect(screen.getByRole("link", { name: "Cerrar" })).toHaveAttribute("href", "/");
  });

  it("envía las credenciales sin espacios alrededor del usuario", async () => {
    auth.signIn.mockResolvedValue({ error: "Contraseña incorrecta" });
    render(<LoginPage />);
    fillAndSubmit(" 1020304050 ");
    expect(await screen.findByRole("alert")).toHaveTextContent("Contraseña incorrecta");
    expect(auth.signIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({ email: "1020304050", password: "Clave12345", redirect: false }),
    );
  });

  it("muestra el estado de carga y no permite otro envío", () => {
    auth.signIn.mockReturnValue(new Promise(() => {}));
    render(<LoginPage />);
    fillAndSubmit();
    expect(screen.getByRole("button", { name: "Verificando…" })).toBeDisabled();
  });

  it("muestra y oculta la contraseña", () => {
    render(<LoginPage />);
    const password = screen.getByLabelText("Contraseña");
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
    expect(password).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
    expect(password).toHaveAttribute("type", "password");
  });

  it("pide el PIN cuando el servidor lo exige y avisa si es incorrecto", async () => {
    auth.signIn.mockResolvedValue({ error: "Código de Seguridad (PIN) requerido para Administrador" });
    render(<LoginPage />);
    fillAndSubmit("gerente@gym.co");
    expect(await screen.findByRole("dialog", { name: "Verificación de seguridad" })).toBeInTheDocument();

    auth.signIn.mockResolvedValue({ error: "PIN de seguridad incorrecto" });
    fireEvent.change(screen.getByLabelText("PIN de 4 dígitos"), { target: { value: "1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    expect(await screen.findByText("PIN de seguridad incorrecto. Intenta de nuevo.")).toBeInTheDocument();
    expect(auth.signIn).toHaveBeenLastCalledWith("credentials", expect.objectContaining({ pin: "1234" }));
  });

  it("cierra la sesión si llega sin permisos de administrador", () => {
    query.current = "error=AccessDenied&callbackUrl=/admin";
    render(<LoginPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("No tienes permisos de administrador.");
    expect(auth.signOut).toHaveBeenCalledWith({ redirect: false });
  });

  it("el correo del administrador no se trata distinto: decide el servidor", async () => {
    auth.signIn.mockResolvedValue({ error: "Contraseña incorrecta" });
    render(<LoginPage />);
    fillAndSubmit(["admin@action", "fitness.com"].join(""));
    expect(await screen.findByRole("alert")).toHaveTextContent("Contraseña incorrecta");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("recibe con el mensaje del sistema y marca el formulario como ocupado al enviar", () => {
    auth.signIn.mockReturnValue(new Promise(() => {}));
    render(<LoginPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tu turno empieza aquí.");
    fillAndSubmit();
    expect(document.querySelector("form")).toHaveAttribute("aria-busy", "true");
  });

  it("ofrece el registro de colaboradores", () => {
    render(<LoginPage />);
    expect(screen.getByRole("link", { name: "Crea tu cuenta de colaborador" })).toHaveAttribute("href", "/register");
  });
});
