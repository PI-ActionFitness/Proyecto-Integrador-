import Link from "next/link";
import { NomiflexMark, ThemeToggle } from "@/components/shell";
import { ACTION_FITNESS_LOCATIONS } from "@/lib/constants";
import { CURRENT_TENANT, PLATFORM_NAME } from "@/lib/tenant";

// Pizarra de ejemplo: horarios reales de los tipos de turno (constants.ts), eje de 05:00 a 23:00.
const BOARD_START = 5;
const BOARD_HOURS = 18;
const NIGHT_START = 19;

interface PreviewShift {
  from: number;
  to: number;
  pending?: boolean;
}

interface PreviewRow {
  name: string;
  shifts: PreviewShift[];
}

const PREVIEW_ROWS: PreviewRow[] = [
  { name: "Valentina", shifts: [{ from: 5 + 20 / 60, to: 9 + 35 / 60 }, { from: 17 + 10 / 60, to: 20 + 20 / 60 }] },
  { name: "Andrés", shifts: [{ from: 5, to: 13 }] },
  { name: "Camila", shifts: [{ from: 10, to: 18 }] },
  { name: "Julián", shifts: [{ from: 13, to: 21 }, { from: 21, to: 22, pending: true }] },
];

const NOW_HOUR = 18 + 40 / 60;
const TICKS = [5, 9, 13, 17];

function pct(hour: number): string {
  return `${((hour - BOARD_START) / BOARD_HOURS) * 100}%`;
}

const STEPS = [
  {
    title: "Cada persona registra su turno",
    body: "Elige el tipo de turno de su sede y ve al instante cuántas horas son nocturnas o extra.",
    tone: "border-accent text-accent-ink",
  },
  {
    title: "La gerencia revisa lo pendiente",
    body: "Aprueba horas extra, solicitudes de acceso y cambios de horario desde una sola lista.",
    tone: "border-live text-live-ink",
  },
  {
    title: "Cierras la quincena",
    body: "Se consolidan recargos y auxilio de transporte, y salen los desprendibles y el Excel para pagar.",
    tone: "border-money text-money",
  },
];

const FEATURES = [
  { title: "Sedes y centros de costo", body: "La nómina sale separada por sede, lista para contabilidad." },
  { title: "Roles por sede", body: "Gerencia, coaches, asesores y aseo ven lo que les toca." },
  {
    title: "Las reglas de tu gimnasio",
    body: "Turno partido entre semana o coaches solo en la mañana el fin de semana.",
  },
  { title: "La ley de Colombia", body: "Festivos con Ley Emiliani, recargo nocturno desde las 19:00 y salario mínimo vigente." },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3">
          <Link href="/" className="rounded-md text-ink">
            <NomiflexMark />
          </Link>
          <nav aria-label="Secciones de la página" className="flex flex-1 flex-wrap gap-x-6 gap-y-1 text-sm font-medium">
            <a href="#como" className="text-ink-2 hover:text-ink">Cómo funciona</a>
            <a href="#sedes" className="text-ink-2 hover:text-ink">Varias sedes</a>
            <a href="#gimnasios" className="text-ink-2 hover:text-ink">{CURRENT_TENANT.name}</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle className="border border-line text-ink-2 hover:bg-surface-2" />
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface-2">
              Iniciar sesión
            </Link>
            <Link href="/register" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover">
              Crear cuenta
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-24">
          <div>
            <h1 className="max-w-[13ch] text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-5xl">
              Turnos y nómina para gimnasios con varias sedes
            </h1>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-ink-2">
              Tu equipo registra cada turno desde el celular. {PLATFORM_NAME} separa horas diurnas, nocturnas,
              dominicales y extras según la ley colombiana, y deja la quincena lista para pagar, sede por sede.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="inline-flex min-h-12 items-center rounded-lg bg-accent px-6 text-[15px] font-semibold text-white hover:bg-accent-hover">
                Crear cuenta de colaborador
              </Link>
              <Link href="/login" className="inline-flex min-h-12 items-center rounded-lg border border-line bg-surface px-6 text-[15px] font-semibold text-ink hover:bg-surface-2">
                Entrar a {CURRENT_TENANT.name}
              </Link>
            </div>
          </div>

          <figure className="m-0 rounded-2xl border border-line bg-surface p-5 sm:p-6" aria-label="Ejemplo de la pizarra de turnos de una sede">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[15px] font-bold">CC Viva, hoy</p>
              <p className="text-sm text-ink-3 tabular-nums">3 personas en turno a las 18:40</p>
            </div>
            <div className="mt-5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3">
              <div />
              <div className="relative h-5 text-xs text-ink-3 tabular-nums" aria-hidden="true">
                {TICKS.map((hour) => (
                  <span key={hour} className="absolute" style={{ left: pct(hour) }}>
                    {String(hour).padStart(2, "0")}
                  </span>
                ))}
                <span className="absolute font-semibold text-ink-2" style={{ left: pct(NIGHT_START) }}>
                  19 nocturno
                </span>
              </div>
              <ul className="space-y-2.5 py-2 text-sm font-semibold">
                {PREVIEW_ROWS.map((row) => (
                  <li key={row.name} className="flex h-7 items-center">{row.name}</li>
                ))}
              </ul>
              <div className="relative space-y-2.5 py-2" aria-hidden="true">
                <div className="absolute inset-y-0 right-0 rounded-md bg-accent-soft" style={{ left: pct(NIGHT_START) }} />
                {PREVIEW_ROWS.map((row) => (
                  <div key={row.name} className="relative h-7">
                    {row.shifts.map((shift) => (
                      <div
                        key={shift.from}
                        className={`absolute h-7 rounded-md ${shift.pending ? "border-[1.5px] border-dashed border-live-ink bg-live-soft" : "bg-accent"}`}
                        style={{ left: pct(shift.from), width: `${((shift.to - shift.from) / BOARD_HOURS) * 100}%` }}
                      />
                    ))}
                  </div>
                ))}
                <div className="absolute -inset-y-1 w-0.5 bg-live" style={{ left: pct(NOW_HOUR) }} />
              </div>
            </div>
            <figcaption className="mt-4 text-sm leading-relaxed text-ink-2">
              La franja clara marca el recargo nocturno. La hora extra de Julián espera aprobación de la gerencia.
            </figcaption>
          </figure>
        </section>

        <section id="como" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-3xl font-extrabold tracking-tight">De turno registrado a quincena pagada</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className={`border-t-[3px] pt-5 ${step.tone.split(" ")[0]}`}>
                  <p className={`text-sm font-bold ${step.tone.split(" ")[1]}`}>Paso {index + 1}</p>
                  <h3 className="mt-1.5 text-lg font-bold text-ink">{step.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-2">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="sedes" className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <h2 className="max-w-[16ch] text-3xl font-extrabold tracking-tight">Un espacio por gimnasio, todas sus sedes adentro</h2>
            <p className="mt-4 max-w-[42ch] leading-relaxed text-ink-2">
              Cada gimnasio ve solo sus datos. Dentro, cada sede tiene su centro de costo, su equipo y su pizarra del día.
            </p>
          </div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="border-b border-line py-5">
                <dt className="font-bold">{feature.title}</dt>
                <dd className="mt-1.5 leading-relaxed text-ink-2">{feature.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="gimnasios" className="bg-shell text-shell-ink">
          <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-16 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">
                {CURRENT_TENANT.name} opera sus sedes de {CURRENT_TENANT.city} en {PLATFORM_NAME}
              </h2>
              <p className="mt-4 max-w-[46ch] leading-relaxed text-shell-ink-2">
                Fue el primer gimnasio en la plataforma: sus reglas de turnos dieron forma a la pizarra y al cierre de quincena.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-3 tabular-nums">
              {ACTION_FITNESS_LOCATIONS.map((location) => (
                <li key={location.costCenterCode} className="rounded-xl border border-shell-line p-4">
                  <span className="block font-bold">{location.name}</span>
                  <span className="text-sm text-shell-ink-2">Centro de costo {location.costCenterCode}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-20">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">¿Trabajas en {CURRENT_TENANT.name}?</h2>
            <p className="mt-2 text-ink-2">Crea tu cuenta; la gerencia de tu sede la aprueba antes del primer turno.</p>
          </div>
          <Link href="/register" className="inline-flex min-h-12 items-center rounded-lg bg-accent px-6 text-[15px] font-semibold text-white hover:bg-accent-hover">
            Crear cuenta de colaborador
          </Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 py-6 text-sm text-ink-3">
          <p>
            © {new Date().getFullYear()} {PLATFORM_NAME}. Turnos y nómina para gimnasios en Colombia.
          </p>
          <div className="flex gap-5">
            <Link href="/login" className="hover:text-ink">Iniciar sesión</Link>
            <Link href="/register" className="hover:text-ink">Crear cuenta</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
