import Link from "next/link";
import { NomiflexMark } from "@/components/shell";
import { PLATFORM_NAME } from "@/lib/tenant";

const COLUMNS = [
  {
    title: "Producto",
    links: [
      { href: "#funciones", label: "Funciones" },
      { href: "#planes", label: "Planes" },
      { href: "/registrar-gimnasio", label: "Registrar mi gimnasio" },
    ],
  },
  {
    title: "Tu cuenta",
    links: [
      { href: "/login", label: "Iniciar sesión" },
      { href: "/register", label: "Crear cuenta de colaborador" },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="public-footer overflow-hidden">
      <div className="page-shell pt-16 sm:pt-24">
        <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <NomiflexMark size={40} tone="public" className="[&>span:last-child]:text-2xl" />
            <p className="mt-5 max-w-[26ch] text-2xl font-medium leading-snug">Del turno al pago, sin cuentas a mano.</p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="font-bold text-[#ffc21a]">{column.title}</p>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="inline-flex min-h-11 items-center text-lg underline-offset-4 hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-14 border-t border-white/20 pt-6 text-white/75">
          © {new Date().getFullYear()} {PLATFORM_NAME}
        </p>
        {/* Cierre de marca: el nombre a todo el ancho, cortado por el borde de la página */}
        <div aria-hidden="true" className="footer-wordmark">
          <p className="display-title">{PLATFORM_NAME}</p>
        </div>
      </div>
    </footer>
  );
}
