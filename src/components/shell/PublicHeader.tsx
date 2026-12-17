"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { NomiflexMark } from "./NomiflexMark";
import { ThemeToggle } from "./ThemeToggle";

export interface PublicNavLink {
  href: string;
  label: string;
}

interface PublicHeaderProps {
  links: PublicNavLink[];
}

// Cabecera de las páginas públicas: enlaces en línea desde md, menú desplegable en móvil.
export function PublicHeader({ links }: PublicHeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const close = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  };

  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) close(true);
      }}
    >
      <div className="page-shell flex h-16 items-center gap-6">
        <Link href="/" className="rounded-md text-ink" onClick={() => close()}>
          <NomiflexMark />
        </Link>

        <nav aria-label="Secciones de la página" className="hidden flex-1 gap-6 text-sm font-medium md:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="text-ink-2 hover:text-ink">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <ThemeToggle className="border border-line text-ink-2 hover:bg-surface-2" />
          <Link
            href="/login"
            className="hidden min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface-2 sm:inline-flex"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/register"
            className="hidden min-h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover sm:inline-flex"
          >
            Crear cuenta
          </Link>
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-controls="public-menu"
            aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-2 md:hidden"
          >
            {isOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="public-menu" hidden={!isOpen} className="border-t border-line bg-surface md:hidden">
        <nav aria-label="Menú" className="page-shell flex flex-col py-3">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => close()}
              className="flex min-h-12 items-center rounded-lg px-2 text-base font-medium text-ink hover:bg-surface-2"
            >
              {link.label}
            </a>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:hidden">
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line text-sm font-semibold text-ink hover:bg-surface-2"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-white hover:bg-accent-hover"
            >
              Crear cuenta
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
