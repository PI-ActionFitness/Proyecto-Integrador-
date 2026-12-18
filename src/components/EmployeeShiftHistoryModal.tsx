"use client";

import React, { useMemo, useState, useEffect } from "react";
import { X, Calendar, Download, Filter, Search, History } from "lucide-react";
import { WorkLog } from "@/types/payroll";
import { toIsoDateUTC } from "@/lib/fortnight-status";
import { WorkLogTable } from "@/components/WorkLogTable";

export type EmployeePeriodFilter = "Q1" | "Q2" | "ALL";

const MONTHS = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

interface EmployeeShiftHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  initialYear: number;
  initialMonth: number;
  initialPeriod: EmployeePeriodFilter;
  onLogChanged: () => void;
}

export default function EmployeeShiftHistoryModal({
  isOpen,
  onClose,
  logs,
  initialYear,
  initialMonth,
  initialPeriod,
  onLogChanged,
}: EmployeeShiftHistoryModalProps) {
  const [year, setYear] = useState<number>(initialYear);
  const [month, setMonth] = useState<number>(initialMonth);
  const [period, setPeriod] = useState<EmployeePeriodFilter>(initialPeriod);
  const [shiftTypeFilter, setShiftTypeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setYear(initialYear);
      setMonth(initialMonth);
      setPeriod(initialPeriod);
      setShiftTypeFilter("ALL");
      setSearchQuery("");
    }
  }, [isOpen, initialYear, initialMonth, initialPeriod]);

  const years = useMemo(() => {
    const base = new Set<number>([initialYear - 1, initialYear, initialYear + 1]);
    for (const log of logs) {
      const y = Number(toIsoDateUTC(log.date).slice(0, 4));
      if (!Number.isNaN(y)) base.add(y);
    }
    return Array.from(base).sort((a, b) => b - a);
  }, [logs, initialYear]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    return logs.filter((log) => {
      const iso = toIsoDateUTC(log.date);
      const [yStr, mStr, dStr] = iso.split("-");
      const logYear = Number(yStr);
      const logMonth = Number(mStr);
      const logDay = Number(dStr);

      if (logYear !== year || logMonth !== month) return false;
      if (period === "Q1" && logDay > 15) return false;
      if (period === "Q2" && logDay <= 15) return false;
      if (shiftTypeFilter !== "ALL" && log.shiftType !== shiftTypeFilter) return false;

      if (q) {
        const haystack = [
          iso,
          log.shiftType,
          log.location?.name || "",
          log.authorizedBy || "",
        ]
          .join(" ")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [logs, year, month, period, shiftTypeFilter, searchQuery]);

  if (!isOpen) return null;

  const monthName = MONTHS.find((m) => m.value === month)?.label || `Mes ${month}`;
  const periodLabel =
    period === "Q1"
      ? `${monthName} ${year} · Q1 (01-15)`
      : period === "Q2"
      ? `${monthName} ${year} · Q2 (16-fin)`
      : `${monthName} ${year} · Mes completo`;

  const exportHref = `/api/export?month=${month}&year=${year}&period=${period}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-history-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2
                id="employee-history-modal-title"
                className="text-base font-black tracking-tight"
              >
                Historial Completo de Turnos
              </h2>
              <p className="text-xs text-slate-300">
                Período seleccionado: <strong className="text-amber-300">{periodLabel}</strong> ({filteredLogs.length} registro(s))
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={exportHref}
              download
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar Excel</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Cerrar historial completo"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Filtros */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 shrink-0">
          <div className="lg:col-span-3 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              aria-label="Mes historial"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer flex-1"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Año historial"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 flex items-center bg-white border border-slate-300 rounded-xl p-1">
            {(
              [
                { key: "Q1", label: "Q1 (01-15)" },
                { key: "Q2", label: "Q2 (16-fin)" },
                { key: "ALL", label: "Mes" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPeriod(opt.key)}
                className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  period === opt.key
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              aria-label="Tipo de turno historial"
              value={shiftTypeFilter}
              onChange={(e) => setShiftTypeFilter(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full"
            >
              <option value="ALL">Todos los turnos</option>
              <option value="AM">AM</option>
              <option value="PM">PM</option>
              <option value="PARTIDO">PARTIDO</option>
              <option value="INTERMEDIO">INTERMEDIO</option>
              <option value="DESCANSO">DESCANSO</option>
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              aria-label="Buscar en historial"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar sede o fecha..."
              className="bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none w-full"
            />
          </div>
        </div>

        {/* Tabla reutilizable con scroll horizontal seguro */}
        <div className="p-4 overflow-y-auto flex-1">
          <WorkLogTable
            logs={filteredLogs}
            onLogDeleted={onLogChanged}
            exportHref={exportHref}
            hideHeader
          />
        </div>
      </div>
    </div>
  );
}
