import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Check,
  Clock,
  FileText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Nomiflex • Nómina y turnos al centavo",
  description:
    "Gestiona turnos, recargos nocturnos, horas extras y desprendibles de pago con cumplimiento del CST colombiano.",
};

const features = [
  {
    icon: Calculator,
    title: "Liquidación exacta",
    description:
      "Recargos nocturnos, horas extras, dominicales y festivos calculados con decimales completos. Redondeo solo al resultado final.",
  },
  {
    icon: ShieldCheck,
    title: "Blindaje legal (IBC)",
    description:
      "Ingreso Base de Cotización con piso del SMMLV proporcional y cierres de quincena inmutables para auditoría contable.",
  },
  {
    icon: Clock,
    title: "Turnos en tiempo real",
    description:
      "Cada colaborador registra sus turnos y ve la previsualización de devengados antes de guardar, desde cualquier dispositivo.",
  },
  {
    icon: FileText,
    title: "Desprendibles listos",
    description:
      "Descarga comprobantes de pago en PDF y exporta la planilla consolidada a Excel con un solo clic.",
  },
  {
    icon: BarChart3,
    title: "Analítica por sede",
    description:
      "Panel gerencial con consolidado quincenal, costos por sede y picos de recargos para tomar decisiones a tiempo.",
  },
  {
    icon: ShieldCheck,
    title: "Acceso protegido",
    description:
      "Roles de colaborador y gerencia, contraseñas cifradas y doble factor con PIN para el acceso administrativo.",
  },
];

const highlights = [
  "Cálculo CST 2026",
  "Recargos y extras",
  "IBC sin sanciones",
  "PDF y Excel",
];

const stats = [
  { value: "8", label: "Conceptos de pago" },
  { value: "$0", label: "Diferencia al centavo" },
  { value: "4", label: "Sedes consolidadas" },
  { value: "2FA", label: "Acceso gerencial" },
];

export default function LandingPage() {
  return (
    <main className="bg-slate-50 overflow-hidden">
      {/* Hero */}
      <section className="relative">
        <div
          aria-hidden="true"
          className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-amber-100 blur-3xl opacity-70"
        />
        <div className="page-shell relative grid gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <Sparkles className="h-3.5 w-3.5" />
              Nómina laboral en Colombia · 2026
            </span>

            <h1 className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Turnos y nómina{" "}
              <span className="text-amber-500">al centavo.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
              Deja atrás las planillas en Excel. Registra turnos, liquida recargos
              y genera desprendibles con una sola herramienta, lista para tu
              auditoría y el Código Sustantivo del Trabajo.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-600 active:bg-amber-700"
              >
                Crear cuenta
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition-all hover:bg-slate-100"
              >
                Iniciar sesión
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
              {highlights.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-amber-500" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Vista previa del producto (mockup sencillo) */}
          <div className="mx-auto w-full max-w-lg">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Resumen de quincena
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    Sede Viva · Barranquilla
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-slate-700">
                  EN CURSO
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Horas
                  </p>
                  <p className="mt-1 font-mono text-lg font-black text-slate-900">
                    186.5
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Recargos
                  </p>
                  <p className="mt-1 font-mono text-lg font-black text-slate-900">
                    26 h
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    Devengado
                  </p>
                  <p className="mt-1 font-mono text-sm font-black text-emerald-600">
                    $4.2 M
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-bold text-slate-700">
                  Distribución de la nómina
                </p>
                {[
                  { label: "Ordinarias", width: "78%", color: "bg-amber-500" },
                  { label: "Extras", width: "42%", color: "bg-emerald-500" },
                  { label: "Recargos", width: "26%", color: "bg-blue-500" },
                ].map((bar) => (
                  <div key={bar.label} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-[11px] font-semibold text-slate-500">
                      {bar.label}
                    </span>
                    <div className="h-2 flex-1 rounded-full bg-slate-100">
                      <div
                        className={`h-2 rounded-full ${bar.color}`}
                        style={{ width: bar.width }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cifras rápidas */}
      <section className="border-y border-slate-200 bg-white">
        <div className="page-shell grid grid-cols-2 gap-4 py-8 lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="font-mono text-2xl font-black text-slate-900 sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Funcionalidades */}
      <section className="page-shell py-16 sm:py-20">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            Todo lo que tu quincena necesita
          </h2>
          <p className="text-sm text-slate-500 sm:text-base">
            Diseñado para la operación real de gimnasios: turnos rotativos,
            recargos nocturnos y cierres que deben cuadrar con contabilidad.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-black text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA final */}
      <section className="page-shell pb-16">
        <div className="space-y-5 rounded-3xl bg-slate-950 px-6 py-12 text-center sm:px-12">
          <h2 className="text-2xl font-black tracking-tight text-slate-100 sm:text-3xl">
            Empieza a liquidar con tranquilidad
          </h2>
          <p className="mx-auto max-w-xl text-sm text-slate-400">
            Accede como colaborador para registrar tus turnos o como gerente
            para supervisar todas las sedes en un solo lugar.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 transition-all hover:bg-amber-600"
            >
              Crear cuenta
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-amber-500/40 px-6 py-3 text-sm font-bold text-slate-100 transition-all hover:bg-white/5"
            >
              Ya tengo cuenta
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="page-shell flex flex-col items-center justify-between gap-3 py-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Action Fitness · Nomiflex</p>
          <div className="flex items-center gap-5 font-semibold">
            <Link href="/login" className="hover:text-slate-900">
              Iniciar sesión
            </Link>
            <Link href="/register" className="hover:text-slate-900">
              Registro
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
