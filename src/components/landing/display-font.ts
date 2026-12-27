import { Archivo } from "next/font/google";

// Titulares de las páginas públicas; se usa con la clase .display-title (globals.css).
export const displayFont = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-display",
  display: "swap",
});
