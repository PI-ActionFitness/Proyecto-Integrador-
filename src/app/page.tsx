import Link from "next/link";
import { displayFont, GymMoments, PhotoBars, PublicFooter } from "@/components/landing";
import { PublicHeader } from "@/components/shell";

const REGISTER_PATH = "/registrar-gimnasio";
const BUTTON = "inline-flex min-h-15 w-full items-center justify-center rounded-lg px-8 text-lg font-bold sm:w-auto";

const PLANS = ["Una sede", "De 2 a 5", "6 o más"];

export default function LandingPage() {
  return (
    <div className={`${displayFont.variable} public-theme min-h-screen bg-canvas text-ink`}>
      <div className="public-hero overflow-hidden">
        <PublicHeader
          links={[
            { href: "#funciones", label: "Funciones" },
            { href: "#planes", label: "Planes" },
          ]}
        />
        <section className="page-shell grid items-center gap-x-6 gap-y-12 pb-16 pt-10 lg:grid-cols-[minmax(0,9fr)_minmax(0,12fr)] lg:pb-20 lg:pt-6">
          <div>
            <h1 className="display-title text-[11.6vw] sm:text-[min(11.4vw,5.5rem)] lg:text-[4.9vw]">
              Cada turno, <span className="block">bien pagado.</span>
            </h1>
            <p className="mt-6 max-w-[24ch] text-xl font-medium leading-snug sm:text-2xl">
              Turnos y nómina para gimnasios en Colombia.
            </p>
            <div className="mt-9">
              <Link href={REGISTER_PATH} className={`public-cta ${BUTTON}`}>
                Registrar mi gimnasio
              </Link>
            </div>
          </div>
          <PhotoBars className="-mr-10 sm:mr-0 lg:-mr-24" />
        </section>
      </div>

      <main>
        <section id="funciones" aria-labelledby="funciones-titulo" className="page-shell scroll-mt-4 py-16 sm:py-28">
          <h2 id="funciones-titulo" className="display-title mb-10 max-w-[15ch] text-[2.6rem] sm:mb-14 sm:text-6xl">
            De la primera clase al día de pago
          </h2>
          <GymMoments />
        </section>

        <section id="planes" aria-labelledby="planes-titulo" className="public-plans scroll-mt-4">
          <div className="page-shell py-16 sm:py-24">
            <div className="grid gap-x-9 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,12fr)] lg:items-end">
              <h2 id="planes-titulo" className="display-title text-5xl xl:text-6xl">Elige por sedes</h2>
              <ul className="grid gap-x-9 gap-y-8 sm:grid-cols-3">
                {PLANS.map((plan) => (
                  <li key={plan} className="border-t-[5px] border-[var(--public-rule)] pt-5">
                    <h3 className="text-3xl font-bold">{plan}</h3>
                    <p className="mt-1.5 text-lg font-medium">Precio por definir</p>
                  </li>
                ))}
              </ul>
            </div>
            <Link href={REGISTER_PATH} className={`public-cta mt-14 ${BUTTON}`}>
              Registrar mi gimnasio
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
