import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SessionProviderWrapper } from "@/components/SessionProviderWrapper";
import { ToastProvider } from "@/components/ToastProvider";
import { AppShell } from "@/components/shell";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Nomiflex • Turnos y nómina para gimnasios",
  description: "Registro de turnos, recargos y nómina quincenal para gimnasios con varias sedes en Colombia.",
};

// Aplica el tema guardado (o el del sistema) antes de pintar, para evitar el parpadeo.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)t="dark";if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-theme="light" className={`${inter.variable} overflow-x-clip w-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased overflow-x-clip w-full">
        <SessionProviderWrapper>
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
