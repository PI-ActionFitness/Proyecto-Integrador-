import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { displayFont, PhotoBars, PublicCloseControls } from "@/components/landing";
import { LoginForm } from "@/components/login";
import { NomiflexMark } from "@/components/shell";

export const metadata: Metadata = { title: "Iniciar sesión • Nomiflex" };

// El formulario repite las tres barras del logo y la foto responde al campo activo (.login-stage).
export default function LoginPage() {
  return (
    <div className={`${displayFont.variable} public-theme public-hero login-stage relative min-h-screen overflow-hidden text-ink`}>
      <Link href="/" aria-label="Nomiflex, volver al inicio" className="absolute left-4 top-6 z-10 inline-flex rounded-md sm:left-6 lg:left-12">
        <NomiflexMark size={32} tone="public" />
      </Link>
      <PublicCloseControls />
      <main className="grid min-h-screen grid-cols-[auto_minmax(0,1fr)] content-start items-center gap-x-6 px-4 pb-12 pt-24 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:content-center lg:gap-x-12 lg:px-12 lg:pb-10 lg:pt-20">
        <h1 className="display-title max-w-[8ch] text-[min(2.3rem,9.4vw)] sm:text-6xl lg:col-start-2 lg:max-w-none lg:self-end lg:text-[4vw]">
          Tu turno empieza aquí.
        </h1>
        <div className="login-photo -mr-10 justify-self-end sm:-mr-16 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:-ml-32 lg:mr-0 lg:justify-self-start">
          <PhotoBars className="w-[46vw] sm:w-96 lg:w-[min(58vw,calc((100vh-9rem)*1.246))]" />
        </div>
        <div className="col-span-2 mt-8 w-full max-w-lg lg:col-span-1 lg:col-start-2 lg:mt-4 lg:self-start">
          <p className="text-lg">Entra a Nomiflex para ver tus turnos y tu nómina.</p>
          <div className="mt-8">
            <Suspense fallback={<p>Cargando formulario…</p>}>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-9">
            ¿Aún no tienes cuenta?{" "}
            <Link href="/register" className="font-semibold text-accent-ink underline underline-offset-4">
              Crea tu cuenta de colaborador
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
