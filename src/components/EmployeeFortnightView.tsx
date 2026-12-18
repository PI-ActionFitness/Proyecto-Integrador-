"use client";

import React, { useMemo, useState, useEffect } from "react";
import {
  Calendar,
  AlertCircle,
  PlusCircle,
  Lock,
  History,
  Clock,
  Pencil,
} from "lucide-react";
import { Employee, WorkLog } from "@/types/payroll";
import { ShiftTypeValue } from "@/lib/constants";
import {
  getFortnightBounds,
  pad2,
  toColombiaIsoDate,
  toIsoDateUTC,
} from "@/lib/fortnight-status";
import { EditWorkLogModal } from "@/components/EditWorkLogModal";
import type { EmployeePeriodFilter } from "@/components/EmployeeShiftHistoryModal";

const WEEKDAYS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const SHIFT_BADGE_STYLES: Record<string, string> = {
  AM: "bg-sky-100 text-sky-800 border-sky-200",
  PM: "bg-indigo-100 text-indigo-800 border-indigo-200",
  PARTIDO: "bg-amber-100 text-amber-900 border-amber-300",
  INTERMEDIO: "bg-teal-100 text-teal-800 border-teal-200",
  DESCANSO: "bg-slate-200 text-slate-700 border-slate-300",
};

interface LocationOption {
  id: string;
  name: string;
  costCenterCode: string;
}

interface EmployeeFortnightViewProps {
  year: number;
  month: number;
  period: EmployeePeriodFilter;
  periodLabel: string;
  periodLogs: WorkLog[];
  employee: Employee | null;
  todayIso?: string;
  employeeCreatedAtIso?: string;
  onSelectMissingDay: (dateIso: string) => void;
  onOpenFullHistory: () => void;
  onLogChanged: () => void;
}

export default function EmployeeFortnightView({
  year,
  month,
  period,
  periodLabel,
  periodLogs,
  employee,
  todayIso,
  employeeCreatedAtIso,
  onSelectMissingDay,
  onOpenFullHistory,
  onLogChanged,
}: EmployeeFortnightViewProps) {
  const [editingLog, setEditingLog] = useState<WorkLog | null>(null);
  const [locations, setLocations] = useState<LocationOption[]>([]);

  useEffect(() => {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setLocations(data);
      })
      .catch(() => {});
  }, []);

  const effectiveToday = todayIso || toColombiaIsoDate(new Date());

  const allDates = useMemo(() => {
    if (period === "Q1" || period === "Q2") {
      return getFortnightBounds(year, month, period).allDates;
    }
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const ym = `${year}-${pad2(month)}`;
    const days: string[] = [];
    for (let d = 1; d <= lastDay; d++) {
      days.push(`${ym}-${pad2(d)}`);
    }
    return days;
  }, [year, month, period]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, WorkLog[]>();
    for (const log of periodLogs) {
      const iso = toIsoDateUTC(log.date);
      const list = map.get(iso) || [];
      list.push(log);
      map.set(iso, list);
    }
    return map;
  }, [periodLogs]);

  const recentLogs = useMemo(() => {
    return [...periodLogs]
      .sort((a, b) => toIsoDateUTC(b.date).localeCompare(toIsoDateUTC(a.date)))
      .slice(0, 8);
  }, [periodLogs]);

  return (
    <div className="space-y-5">
      {/* Tarjeta 1: Mi Quincena (Grid Calendario) */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                Mi Quincena
              </h2>
              <p className="text-[11px] text-slate-500">{periodLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-500" /> Turno
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-400" /> Falta (clic para registrar)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300" /> Futuro
            </span>
          </div>
        </div>

        <div className="p-4 grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          {allDates.map((dateIso) => {
            const dayLogs = logsByDate.get(dateIso) || [];
            const isFuture = dateIso > effectiveToday;
            const isBeforeHire =
              Boolean(employeeCreatedAtIso) && dateIso < employeeCreatedAtIso!;
            const isMissing = !isFuture && !isBeforeHire && dayLogs.length === 0;
            const dateObj = new Date(`${dateIso}T12:00:00Z`);
            const dayNum = dateObj.getUTCDate();
            const weekday = WEEKDAYS_ES[dateObj.getUTCDay()];

            if (isFuture || isBeforeHire) {
              return (
                <div
                  key={dateIso}
                  data-testid={`employee-day-${dateIso}`}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 flex flex-col justify-between min-h-[82px]"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>{weekday}</span>
                    <span className="font-mono">{dayNum}</span>
                  </div>
                  <div className="text-center text-base font-bold text-slate-300">—</div>
                </div>
              );
            }

            if (isMissing) {
              return (
                <button
                  key={dateIso}
                  type="button"
                  data-testid={`employee-day-${dateIso}`}
                  onClick={() => onSelectMissingDay(dateIso)}
                  className="p-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100/80 hover:border-red-400 text-red-800 flex flex-col justify-between min-h-[82px] transition-all cursor-pointer text-left"
                  title={`Registrar turno para el ${dateIso}`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold w-full">
                    <span>{weekday}</span>
                    <span className="font-mono">{dayNum}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1 text-[11px] font-black text-red-700">
                    <AlertCircle className="w-3 h-3 text-red-500 shrink-0" />
                    <span>Falta</span>
                  </div>
                  <span className="text-[10px] font-semibold text-red-600 flex items-center justify-center gap-0.5">
                    <PlusCircle className="w-2.5 h-2.5" /> Cargar
                  </span>
                </button>
              );
            }

            const primaryLog = dayLogs[0];
            const isClosed = Boolean(primaryLog.isClosed);
            const badgeClass =
              SHIFT_BADGE_STYLES[primaryLog.shiftType] || SHIFT_BADGE_STYLES.AM;

            return (
              <button
                key={dateIso}
                type="button"
                data-testid={`employee-day-${dateIso}`}
                disabled={isClosed}
                onClick={() => {
                  if (!isClosed) setEditingLog(primaryLog);
                }}
                className={`p-2.5 rounded-xl border bg-white flex flex-col justify-between min-h-[82px] text-left transition-all ${
                  isClosed
                    ? "border-slate-200 cursor-default"
                    : "border-slate-200 hover:border-amber-400 hover:shadow-xs cursor-pointer"
                }`}
                title={
                  isClosed
                    ? "Quincena cerrada: turno de solo lectura"
                    : "Clic para editar turno"
                }
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 w-full">
                  <span>{weekday}</span>
                  <span className="font-mono">{dayNum}</span>
                </div>

                <div className="flex items-center justify-between gap-1 mt-1">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black border ${badgeClass}`}
                  >
                    {primaryLog.shiftType}
                  </span>
                  {isClosed ? (
                    <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                  ) : (
                    <Pencil className="w-3 h-3 text-slate-400 shrink-0" />
                  )}
                </div>

                <span className="text-[10px] font-mono text-slate-500 truncate w-full mt-0.5">
                  {primaryLog.shiftType === "DESCANSO"
                    ? "0 hrs"
                    : `${primaryLog.hoursWorked} hrs`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tarjeta 2: Últimos turnos (máx 8 filas con scroll interno) */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                Últimos Turnos ({periodLogs.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Mostrando los más recientes de {periodLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFullHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            <span>Ver historial completo</span>
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No tienes turnos registrados en <strong>{periodLabel}</strong> todavía.
          </div>
        ) : (
          <div className="max-h-[320px] overflow-y-auto overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs text-slate-600 whitespace-nowrap">
              <thead className="bg-slate-800 text-slate-100 text-[10px] uppercase tracking-wider sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3.5">Fecha</th>
                  <th className="py-2.5 px-3">Turno / Horario</th>
                  <th className="py-2.5 px-3 text-right">Horas</th>
                  <th className="py-2.5 px-3 text-center">Festivo</th>
                  <th className="py-2.5 px-3.5 text-right">Total Liquidado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {recentLogs.map((log) => {
                  const badgeClass =
                    SHIFT_BADGE_STYLES[log.shiftType] || SHIFT_BADGE_STYLES.AM;
                  const isRestOrZero =
                    log.shiftType === "DESCANSO" || log.hoursWorked === 0;

                  return (
                    <tr
                      key={log.id}
                      onClick={() => {
                        if (!log.isClosed) setEditingLog(log);
                      }}
                      className={`odd:bg-white even:bg-slate-50/60 transition-colors ${
                        log.isClosed ? "" : "hover:bg-amber-50/40 cursor-pointer"
                      }`}
                    >
                      <td className="py-2.5 px-3.5 font-bold text-slate-900">
                        {new Date(log.date).toLocaleDateString("es-CO", {
                          timeZone: "UTC",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black border mr-1.5 ${badgeClass}`}
                        >
                          {log.shiftType}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600">
                          {log.shiftType === "DESCANSO"
                            ? "Día libre"
                            : log.shiftType === "PARTIDO" && log.startTime2
                            ? `${log.startTime1}-${log.endTime1} / ${log.startTime2}-${log.endTime2}`
                            : `${log.startTime1} a ${log.endTime1}`}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                        {log.hoursWorked} hrs
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {isRestOrZero ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                            N/A
                          </span>
                        ) : log.isHoliday ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            SÍ (1.90x)
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">NO</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono">
                        <span className="font-black text-slate-900">
                          ${log.totalPayment.toLocaleString("es-CO")}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1">COP</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de edición al hacer clic en un turno abierto */}
      {editingLog && (
        <EditWorkLogModal
          isOpen={Boolean(editingLog)}
          onClose={() => setEditingLog(null)}
          onSuccess={() => {
            setEditingLog(null);
            onLogChanged();
          }}
          workLog={{
            id: editingLog.id,
            employeeId: editingLog.employeeId,
            date: editingLog.date,
            shiftType: editingLog.shiftType as ShiftTypeValue,
            startTime1: editingLog.startTime1,
            endTime1: editingLog.endTime1,
            startTime2: editingLog.startTime2 ?? null,
            endTime2: editingLog.endTime2 ?? null,
            locationId: editingLog.locationId ?? null,
            isHoliday: editingLog.isHoliday,
            hoursWorked: editingLog.hoursWorked,
            totalPayment: editingLog.totalPayment,
            employee: employee
              ? {
                  name: employee.name,
                  documentNumber: employee.documentNumber,
                  role: employee.role,
                  baseSalary: employee.baseSalary,
                }
              : editingLog.employee ?? null,
          }}
          locations={locations}
        />
      )}
    </div>
  );
}
