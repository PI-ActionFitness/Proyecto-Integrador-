"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  Lock,
  Calendar,
  Clock,
  DollarSign,
  Pencil,
  Trash2,
  PlusCircle,
  AlertCircle,
} from "lucide-react";
import {
  EmployeeFortnightStatusItem,
  EmployeeFortnightWorkLog,
  FortnightPeriod,
  getFortnightBounds,
} from "@/lib/fortnight-status";
import { calculateShiftWithTimes } from "@/lib/calculations";
import { isNextDayHolidayOrSunday, ShiftTypeValue } from "@/lib/constants";
import { EditWorkLogModal } from "@/components/EditWorkLogModal";
import { useToast } from "@/components/ToastProvider";

const SHORT_MONTHS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const WEEKDAYS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const SHIFT_BADGE_STYLES: Record<ShiftTypeValue, string> = {
  AM: "bg-blue-100 text-blue-800 border-blue-200",
  PM: "bg-indigo-100 text-indigo-800 border-indigo-200",
  PARTIDO: "bg-amber-100 text-amber-900 border-amber-300",
  INTERMEDIO: "bg-purple-100 text-purple-800 border-purple-200",
  DESCANSO: "bg-slate-200 text-slate-700 border-slate-300",
};

interface LocationOption {
  id: string;
  name: string;
  costCenterCode: string;
}

interface EmployeeFortnightDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: EmployeeFortnightStatusItem | null;
  year: number;
  month: number;
  period: FortnightPeriod;
  today: string;
  isPeriodClosed: boolean;
  locations: LocationOption[];
  onSelectMissingDay: (employeeId: string, dateIso: string) => void;
  onDataChanged: () => void;
}

export default function EmployeeFortnightDetailModal({
  isOpen,
  onClose,
  employee,
  year,
  month,
  period,
  today,
  isPeriodClosed,
  locations,
  onSelectMissingDay,
  onDataChanged,
}: EmployeeFortnightDetailModalProps) {
  const toast = useToast();
  const [editingLog, setEditingLog] = useState<EmployeeFortnightWorkLog | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const { allDates } = useMemo(
    () => getFortnightBounds(year, month, period),
    [year, month, period]
  );

  const logsByDate = useMemo(() => {
    const map = new Map<string, EmployeeFortnightWorkLog[]>();
    if (!employee) return map;
    for (const log of employee.workLogs) {
      const list = map.get(log.date) || [];
      list.push(log);
      map.set(log.date, list);
    }
    return map;
  }, [employee]);

  // Totales del período recalculados con calculateShiftWithTimes
  const periodTotals = useMemo(() => {
    if (!employee) return { totalHours: 0, estimatedPayment: 0 };
    let totalHours = 0;
    let estimatedPayment = 0;

    for (const log of employee.workLogs) {
      if (log.shiftType === "DESCANSO") continue;
      const calc = calculateShiftWithTimes(
        employee.baseSalary,
        log.startTime1,
        log.endTime1,
        log.shiftType === "PARTIDO" ? log.startTime2 : null,
        log.shiftType === "PARTIDO" ? log.endTime2 : null,
        log.isHoliday,
        isNextDayHolidayOrSunday(log.date)
      );
      totalHours += calc.hoursWorked;
      estimatedPayment += calc.totalPayment;
    }

    return {
      totalHours: Number(totalHours.toFixed(2)),
      estimatedPayment: Math.round(estimatedPayment),
    };
  }, [employee]);

  if (!isOpen || !employee) return null;

  const periodHeaderLabel = `${SHORT_MONTHS[month - 1] || month} ${year} · ${period}`;

  const handleDeleteLog = async (log: EmployeeFortnightWorkLog) => {
    if (isPeriodClosed || log.isClosed) return;
    setDeletingLogId(log.id);
    try {
      const res = await fetch(`/api/work-logs/${log.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "No se pudo eliminar el turno.");
      }
      toast.success("Turno eliminado correctamente.");
      onDataChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error al eliminar el turno.";
      toast.error(msg);
    } finally {
      setDeletingLogId(null);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fortnight-detail-modal-title"
      >
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="fortnight-detail-modal-title"
                  className="text-base sm:text-lg font-black tracking-tight truncate"
                >
                  {employee.name}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500 text-slate-950">
                  {employee.role}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-slate-800 text-amber-300 border border-slate-700">
                  {periodHeaderLabel}
                </span>
                {isPeriodClosed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-200 border border-red-400/40">
                    <Lock className="w-3 h-3" />
                    Quincena cerrada
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 flex items-center gap-2">
                <span>C.C. {employee.documentNumber}</span>
                {employee.locationName && (
                  <>
                    <span>•</span>
                    <span>{employee.locationName}</span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Cerrar modal de detalle"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Banner de Quincena Cerrada */}
          {isPeriodClosed && (
            <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-950 text-xs font-semibold flex items-center gap-2 shrink-0">
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Quincena cerrada — Los turnos y días faltantes de este período son históricos y de solo lectura.
              </span>
            </div>
          )}

          {/* Leyenda rápida */}
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 inline-block" /> Turno registrado
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-400 inline-block" /> Día faltante (clic para registrar)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" /> Día futuro
              </span>
            </div>
            <span className="font-semibold text-slate-700">
              {employee.registeredWorkdays} turno(s) • {employee.missingCount} día(s) faltante(s)
            </span>
          </div>

          {/* Grid Calendario */}
          <div className="p-4 sm:p-5 overflow-y-auto flex-1">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {allDates.map((dateIso) => {
                const dayLogs = logsByDate.get(dateIso) || [];
                const isFuture = dateIso > today;
                const isMissing = !isFuture && dayLogs.length === 0;
                const dateObj = new Date(`${dateIso}T12:00:00Z`);
                const dayNum = dateObj.getUTCDate();
                const weekdayLabel = WEEKDAYS_ES[dateObj.getUTCDay()];

                if (isFuture) {
                  return (
                    <div
                      key={dateIso}
                      data-testid={`calendar-day-${dateIso}`}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 flex flex-col justify-between min-h-[104px]"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>{weekdayLabel}</span>
                        <span className="font-mono">{dayNum}</span>
                      </div>
                      <div className="text-center py-2 text-lg font-bold text-slate-300">—</div>
                      <span className="text-[10px] text-center text-slate-400">Futuro</span>
                    </div>
                  );
                }

                if (isMissing) {
                  return (
                    <button
                      key={dateIso}
                      type="button"
                      data-testid={`calendar-day-${dateIso}`}
                      disabled={isPeriodClosed}
                      onClick={() => {
                        onSelectMissingDay(employee.employeeId, dateIso);
                        onClose();
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between min-h-[104px] transition-all ${
                        isPeriodClosed
                          ? "bg-red-50/50 border-red-200 text-red-400 cursor-not-allowed"
                          : "bg-red-50 border-red-200 hover:border-red-400 hover:bg-red-100/70 text-red-800 cursor-pointer shadow-2xs"
                      }`}
                      title={
                        isPeriodClosed
                          ? "Quincena cerrada"
                          : `Registrar turno para el ${dateIso}`
                      }
                    >
                      <div className="flex items-center justify-between text-xs font-bold w-full">
                        <span>{weekdayLabel}</span>
                        <span className="font-mono">{dayNum}</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 py-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                        <span className="text-xs font-black uppercase tracking-wide text-red-700">
                          Falta
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold flex items-center justify-center gap-1 text-red-600">
                        {isPeriodClosed ? (
                          <>
                            <Lock className="w-3 h-3" /> Cerrado
                          </>
                        ) : (
                          <>
                            <PlusCircle className="w-3 h-3" /> Registrar
                          </>
                        )}
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={dateIso}
                    data-testid={`calendar-day-${dateIso}`}
                    className="p-2.5 rounded-xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between min-h-[104px] gap-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>{weekdayLabel}</span>
                      <span className="font-mono">{dayNum}</span>
                    </div>

                    <div className="space-y-1.5">
                      {dayLogs.map((log) => {
                        const locked = isPeriodClosed || log.isClosed;
                        const badgeClass =
                          SHIFT_BADGE_STYLES[log.shiftType] || SHIFT_BADGE_STYLES.AM;

                        return (
                          <div
                            key={log.id}
                            className="p-1.5 rounded-lg border border-slate-100 bg-slate-50/80 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-black border ${badgeClass}`}
                              >
                                {log.shiftType}
                              </span>
                              {locked ? (
                                <span
                                  title="Quincena cerrada: no editable"
                                  className="text-slate-400"
                                >
                                  <Lock className="w-3 h-3" />
                                </span>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingLog(log)}
                                    className="p-0.5 rounded hover:bg-blue-100 text-blue-600 cursor-pointer"
                                    title="Editar turno"
                                    aria-label={`Editar turno ${dateIso}`}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deletingLogId === log.id}
                                    onClick={() => void handleDeleteLog(log)}
                                    className="p-0.5 rounded hover:bg-red-100 text-red-600 cursor-pointer disabled:opacity-50"
                                    title="Eliminar turno"
                                    aria-label={`Eliminar turno ${dateIso}`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <p className="text-[10px] font-mono text-slate-600 truncate">
                              {log.shiftType === "DESCANSO"
                                ? "Día libre (0h)"
                                : log.shiftType === "PARTIDO" && log.startTime2
                                ? `${log.startTime1}-${log.endTime1} / ${log.startTime2}-${log.endTime2}`
                                : `${log.startTime1} - ${log.endTime1}`}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer con Totales */}
          <div className="px-5 py-3.5 bg-slate-900 text-white border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-400" />
                <span className="text-slate-400">Turnos:</span>
                <strong className="font-mono text-white">
                  {employee.registeredWorkdays}
                </strong>
                {employee.registeredRestDays > 0 && (
                  <span className="text-slate-400">
                    (+{employee.registeredRestDays} desc.)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-400" />
                <span className="text-slate-400">Horas trabajadas:</span>
                <strong className="font-mono text-white">
                  {periodTotals.totalHours} hrs
                </strong>
              </div>

              <div className="flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span className="text-slate-400">
                  Total bruto de turnos (sin auxilio ni deducciones):
                </span>
                <strong className="font-mono text-emerald-400 text-sm">
                  ${periodTotals.estimatedPayment.toLocaleString("es-CO")} COP
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg border border-slate-700 transition-colors cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>

      {/* Modal reutilizable para editar un turno existente */}
      <EditWorkLogModal
        isOpen={Boolean(editingLog)}
        onClose={() => setEditingLog(null)}
        onSuccess={() => {
          setEditingLog(null);
          onDataChanged();
        }}
        workLog={
          editingLog
            ? {
                ...editingLog,
                employee: {
                  name: employee.name,
                  documentNumber: employee.documentNumber,
                  role: employee.role,
                  baseSalary: employee.baseSalary,
                },
              }
            : null
        }
        locations={locations}
      />
    </>
  );
}
