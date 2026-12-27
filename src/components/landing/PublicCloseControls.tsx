import Link from "next/link";
import { X } from "lucide-react";
import { ThemeToggle } from "@/components/shell";

// Tema y cierre, arriba a la derecha de las pantallas públicas con formulario.
export function PublicCloseControls() {
  return (
    <div className="absolute right-2 top-0 z-10 flex h-20 items-center gap-1 sm:right-4 lg:right-10">
      <ThemeToggle className="hover:bg-current/10" />
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold hover:bg-current/10">
        <X className="h-5 w-5" aria-hidden="true" />
        Cerrar
      </Link>
    </div>
  );
}
