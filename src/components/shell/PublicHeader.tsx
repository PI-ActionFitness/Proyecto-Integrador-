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
  const allLinks = [...links, { href: "/login", label: "Iniciar sesión" }];

  const close = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  };

  return (
    <header
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) close(true);
      }}
    >
      <div className="page-shell flex h-20 items-center gap-2">
        <Link href="/" className="mr-auto inline-flex rounded-md" onClick={() => close()}>
          <NomiflexMark size={32} tone="public" />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-9 pr-5 font-semibold md:flex">
          {allLinks.map((link) => (
            <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center underline-offset-8 hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle className="hover:bg-current/10" />
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls="public-menu"
          aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-current/10 md:hidden"
        >
          {isOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
        </button>
      </div>

      <div id="public-menu" hidden={!isOpen} className="bg-surface md:hidden">
        <nav aria-label="Menú" className="page-shell flex flex-col py-3">
          {allLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => close()} className="flex min-h-13 items-center text-lg font-semibold">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
