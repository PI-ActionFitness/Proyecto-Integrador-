import { describe, it, expect } from "vitest";
import { CHANGE_PASSWORD_PATH, passwordGate } from "../password-gate";

describe("passwordGate — cambio de contraseña obligatorio (E1.3)", () => {
  it("sin el flag no interviene", () => {
    expect(passwordGate("/admin", false)).toBe("allow");
    expect(passwordGate("/api/work-logs", false)).toBe("allow");
  });

  it("con el flag, las páginas redirigen a la pantalla de cambio", () => {
    expect(passwordGate("/dashboard", true)).toBe("redirect");
    expect(passwordGate("/admin/locations", true)).toBe("redirect");
  });

  it("con el flag, las API devuelven 403", () => {
    expect(passwordGate("/api/work-logs", true)).toBe("forbid");
    expect(passwordGate("/api/admin/employees/1", true)).toBe("forbid");
  });

  it("deja pasar la pantalla de cambio y la autenticación", () => {
    expect(passwordGate(CHANGE_PASSWORD_PATH, true)).toBe("allow");
    expect(passwordGate("/api/auth/change-password", true)).toBe("allow");
    expect(passwordGate("/api/auth/session", true)).toBe("allow");
    expect(passwordGate("/api/auth/signout", true)).toBe("allow");
  });
});
