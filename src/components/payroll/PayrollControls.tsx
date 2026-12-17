import {
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Unlock,
} from "lucide-react";
import {
  MONTHS,
  YEARS,
  type PeriodStatus,
  type QuincenaPeriod,
} from "./quincenal-calculations";

interface PayrollControlsProps {
  quincenaLabel: string;
  selectedPeriod: QuincenaPeriod;
  setSelectedPeriod: (period: QuincenaPeriod) => void;
  selectedMonth: number;
  setSelectedMonth: (month: number) => void;
  selectedYear: number;
  setSelectedYear: (year: number) => void;
  periodStatus: PeriodStatus;
  isClosed: boolean;
  actionLoading: boolean;
  handleMarkAsPaid: () => void;
  handleToggleCloseQuincena: () => void;
}

// Título, selectores de periodo y acciones de cierre, pago y exportación.
export function PayrollControls({
  quincenaLabel,
  selectedPeriod,
  setSelectedPeriod,
  selectedMonth,
  setSelectedMonth,
  selectedYear,
  setSelectedYear,
  periodStatus,
  isClosed,
  actionLoading,
  handleMarkAsPaid,
  handleToggleCloseQuincena,
}: PayrollControlsProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full min-w-0 overflow-hidden">
      <div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">
          Liquidación Quincenal de Nómina
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Cálculo integral por colaborador de la sede Viva Barranquilla (
          {quincenaLabel})
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto min-w-0">
        {/* Selector de Quincena, Mes y Año */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 bg-slate-50 p-2 sm:p-1.5 rounded-xl border border-slate-300 text-xs w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <Calendar className="w-4 h-4 text-slate-400 ml-1 shrink-0" />
            <select
              value={selectedPeriod}
              onChange={(e) =>
                setSelectedPeriod(e.target.value as QuincenaPeriod)
              }
              className="bg-transparent px-1.5 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer w-full sm:w-auto"
            >
              <option value="QUINCENA_1">Quincena 1 (1 al 15)</option>
              <option value="QUINCENA_2">Quincena 2 (16 al 30/31)</option>
            </select>
          </div>

          <span className="hidden sm:inline text-slate-300">|</span>

          <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-200">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent px-1.5 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer flex-1 sm:flex-none"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <span className="text-slate-300">|</span>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent px-1.5 py-1 font-bold text-slate-800 focus:outline-none cursor-pointer flex-1 sm:flex-none"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Botón Descargar Excel Multi-Pestaña */}
        <a
          href={`/api/admin/export-quincena-excel?year=${selectedYear}&month=${selectedMonth}&periodType=${selectedPeriod}`}
          download
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer w-full sm:w-auto"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          <span>Descargar Excel Multi-Pestaña</span>
        </a>

        {/* Botón Marcar como Pagada (Solo cuando está CERRADA) */}
        {periodStatus === "CERRADA" && (
          <button
            onClick={handleMarkAsPaid}
            disabled={actionLoading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-black shadow-md shadow-emerald-600/20 transition-all cursor-pointer w-full sm:w-auto"
            title="Marcar nómina como PAGADA e inmutable para contabilidad"
          >
            <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
            <span>
              {actionLoading ? "Procesando..." : "Marcar como Pagada"}
            </span>
          </button>
        )}

        {/* Botón Cerrar / Reabrir Quincena */}
        {periodStatus !== "PAGADA" ? (
          <button
            onClick={handleToggleCloseQuincena}
            disabled={actionLoading}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer w-full sm:w-auto ${
              isClosed
                ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                : "bg-slate-900 hover:bg-slate-800 text-white"
            }`}
          >
            {isClosed ? (
              <>
                <Unlock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {actionLoading ? "Procesando..." : "Reabrir Quincena"}
                </span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  {actionLoading ? "Procesando..." : "Cerrar Quincena"}
                </span>
              </>
            )}
          </button>
        ) : (
          <span
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold border border-slate-200 cursor-not-allowed w-full sm:w-auto"
            title="Una quincena pagada es inmutable y no se puede reabrir"
          >
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Inmutable (Pagada)</span>
          </span>
        )}
      </div>
    </div>
  );
}
