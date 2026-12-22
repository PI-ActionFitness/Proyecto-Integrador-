import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    // backend/ tiene sus propios tests y su propia configuración de Vitest.
    exclude: [...configDefaults.exclude, "backend/**"],
  },
});
