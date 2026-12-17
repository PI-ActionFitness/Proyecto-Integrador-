import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ToastProvider } from "@/components/ToastProvider";

describe("ToastProvider (accesibilidad)", () => {
  it("renderiza la región viva desde el inicio, antes de cualquier notificación", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <p>contenido</p>
      </ToastProvider>,
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-label="Notificaciones"');
  });
});
