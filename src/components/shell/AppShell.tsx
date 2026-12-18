"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { Briefcase, CalendarClock, KeyRound, LogOut, MapPin, Menu, X } from "lucide-react";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { CURRENT_TENANT } from "@/lib/tenant";
import { NomiflexMark } from "./NomiflexMark";
import { ThemeToggle } from "./ThemeToggle";

// Rutas sin barra lateral; /cambiar-contrasena bloquea la navegación hasta cambiar la clave.
const PUBLIC_ROUTES = new Set(["/", "/login", "/register", "/cambiar-contrasena"]);
const DESKTOP_QUERY = "(min-width: 64rem)";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Briefcase;
}

function navItemsFor(isAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: "/dashboard", label: isAdmin ? "Turnos del equipo" : "Mis turnos", icon: CalendarClock },
  ];
  if (isAdmin) {
    items.push(
      { href: "/admin", label: "Nómina y equipo", icon: Briefcase },
      { href: "/admin/locations", label: "Sedes", icon: MapPin },
    );
  }
  return items;
}

// La entrada activa es la de ruta más larga que contiene la actual (/admin vs /admin/locations).
function activeHref(items: NavItem[], pathname: string): string | undefined {
  return items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Con el menú móvil abierto: el foco entra al menú, el fondo no se desplaza y se cierra al pasar a escritorio.
  useEffect(() => {
    if (!isMenuOpen) return;
    closeButtonRef.current?.focus();
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsMenuOpen(false);
    };
    desktop.addEventListener("change", onChange);
    return () => {
      root.style.overflow = previousOverflow;
      desktop.removeEventListener("change", onChange);
    };
  }, [isMenuOpen]);

  if (PUBLIC_ROUTES.has(pathname)) return <>{children}</>;

  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";
  const navItems = navItemsFor(isAdmin);
  const currentHref = activeHref(navItems, pathname);
  const displayName = user?.name || user?.email || "";
  const openMenu = () => setIsMenuOpen(true);
  const closeMenu = (restoreFocus = false) => {
    setIsMenuOpen(false);
    if (restoreFocus) menuButtonRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {/* Barra superior solo en pantallas pequeñas */}
      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-shell-line bg-shell px-3 text-shell-ink lg:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={openMenu}
          aria-label="Abrir menú"
          aria-expanded={isMenuOpen}
          aria-controls="app-sidebar"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-shell-hover"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <NomiflexMark size={24} />
        <span className="ml-auto truncate text-sm font-semibold text-shell-ink-2">{CURRENT_TENANT.name}</span>
        <ThemeToggle className="text-shell-ink-2 hover:bg-shell-hover hover:text-shell-ink" />
      </div>

      {isMenuOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          tabIndex={-1}
          onClick={() => closeMenu(true)}
          className="fixed inset-0 z-40 bg-[var(--overlay-backdrop)] lg:hidden"
        />
      )}

      <aside
        id="app-sidebar"
        aria-label="Navegación principal"
        onKeyDown={(event) => {
          if (event.key === "Escape" && isMenuOpen) closeMenu(true);
        }}
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col bg-shell text-shell-ink shadow-2xl duration-200 ease-out lg:visible lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:translate-x-0 lg:shadow-none lg:transition-none ${
          isMenuOpen ? "visible translate-x-0 transition-transform" : "invisible -translate-x-full transition-[transform,visibility]"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard" onClick={() => closeMenu()} className="rounded-md text-shell-ink">
            <NomiflexMark />
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => closeMenu(true)}
            aria-label="Cerrar menú"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-shell-hover lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Gimnasio activo: con una sola organización todavía no se puede cambiar */}
        <div className="mx-3 flex items-center gap-3 rounded-xl border border-shell-line px-3 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-live text-sm font-extrabold text-[var(--bg-brand-surface)]">
            {CURRENT_TENANT.shortName}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{CURRENT_TENANT.name}</span>
            <span className="block truncate text-xs text-shell-ink-2">Gimnasio, {CURRENT_TENANT.city}</span>
          </span>
        </div>

        <nav aria-label="Secciones" className="mt-6 flex-1 overflow-y-auto px-3">
          <p className="px-3 pb-2 text-xs font-medium text-shell-ink-2">Operación</p>
          <ul className="space-y-1">
            {navItems.map(({ href, label, icon: Icon }) => {
              const isActive = href === currentHref;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => closeMenu()}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-shell-active text-shell-ink shadow-[inset_3px_0_0_var(--color-warning)]"
                        : "text-shell-ink-2 hover:bg-shell-hover hover:text-shell-ink"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-shell-line p-3">
          {user && (
            <div className="flex items-center gap-3 px-2 py-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-shell-hover text-xs font-bold">
                {initials(displayName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{displayName}</span>
                <span className="block truncate text-xs text-shell-ink-2">{isAdmin ? "Gerente" : "Colaborador"}</span>
              </span>
            </div>
          )}
          <div className="mt-1 grid grid-cols-3 gap-1 text-shell-ink-2">
            <ThemeToggle className="hover:bg-shell-hover hover:text-shell-ink" />
            <button
              type="button"
              onClick={() => setIsPasswordOpen(true)}
              aria-label="Cambiar contraseña"
              title="Cambiar contraseña"
              className="inline-flex min-h-11 items-center justify-center rounded-lg hover:bg-shell-hover hover:text-shell-ink"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex min-h-11 items-center justify-center rounded-lg hover:bg-shell-hover hover:text-shell-ink"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>

      <ChangePasswordModal isOpen={isPasswordOpen} onClose={() => setIsPasswordOpen(false)} />
    </div>
  );
}
