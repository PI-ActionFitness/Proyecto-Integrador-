import type { ReactNode } from "react";
import Link from "next/link";
import { NomiflexMark } from "@/components/shell";
import { PhotoBars } from "./PhotoBars";
import { PublicCloseControls } from "./PublicCloseControls";
import { displayFont } from "./display-font";

interface PublicSplitLayoutProps {
  title: string;
  children: ReactNode;
}

// Pantalla pública con formulario: panel de marca a la izquierda y contenido a la derecha.
export function PublicSplitLayout({ title, children }: PublicSplitLayoutProps) {
  return (
    <div className={`${displayFont.variable} public-theme relative min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
      <div className="public-hero overflow-hidden px-4 pb-10 sm:px-6 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:px-12">
        <div className="flex h-20 shrink-0 items-center">
          <Link href="/" aria-label="Nomiflex, volver al inicio" className="inline-flex rounded-md">
            <NomiflexMark size={32} tone="public" />
          </Link>
        </div>
        <h1 className="display-title mt-6 text-[2.75rem] sm:text-6xl lg:mb-8 lg:text-[4.2vw]">{title}</h1>
        <PhotoBars className="mt-auto hidden w-[110%] lg:block" />
      </div>
      <PublicCloseControls />
      <main className="px-4 py-10 sm:px-6 sm:py-16 lg:px-16 lg:pt-28">{children}</main>
    </div>
  );
}
