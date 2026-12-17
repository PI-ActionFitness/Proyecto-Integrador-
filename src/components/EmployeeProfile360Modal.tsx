"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  User,
  Briefcase,
  DollarSign,
  Clock,
  Sparkles,
  Calendar,
  Pencil,
  Trash2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useModalA11y } from "@/hooks/useModalA11y";
import { errorMessageOf, toUserErrorMessage } from "@/lib/user-error-message";
import type { EmployeeMetric, ProfileEmployee, ProfileWorkLog } from "@/types/admin";
import type { EditableWorkLog } from "./EditWorkLogModal";

interface LocationItem {
  id: string;
  name: string;
  costCenterCode: string;
}

interface EmployeeProfile360ModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee?: EmployeeMetric["employee"] | null;
  employeeId?: string | null;
  locations: LocationItem[];
  onEditEmployee: (emp: EmployeeMetric["employee"]) => void;
  onEditWorkLog: (log: EditableWorkLog, emp: EmployeeMetric["employee"]) => void;
  onDataChanged?: () => void;
}

export function EmployeeProfile360Modal({
  isOpen,
  onClose,
  employee,
  employeeId,
  onEditEmployee,
  onEditWorkLog,
  onDataChanged,
}: EmployeeProfile360ModalProps) {
  const toast = useToast();
  const targetId = employeeId || employee?.id;

  const [data, setData] = useState<{
    employee: ProfileEmployee;
    metrics: {
      totalHoursWorked: number;
      totalOvertimeHours: number;
      totalHolidayHours: number;
      totalPayment: number;
      shiftsCount: number;
    };
  } | null>(employee ? { employee, metrics: { totalHoursWorked: 0, totalOvertimeHours: 0, totalHolidayHours: 0, totalPayment: 0, shiftsCount: 0 } } : null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProfile = async () => {
    if (!targetId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/employees/${targetId}?_t=${Date.now()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Error al cargar el perfil del colaborador");
      }
      setData(json);
    } catch (err) {
      setError(errorMessageOf(err) || "Ocurrió un error al cargar la información");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && targetId) {
      fetchProfile();
    }
  }, [isOpen, targetId]);

  const dialogA11y = useModalA11y(isOpen && Boolean(targetId), onClose);

  if (!isOpen || !targetId) return null;

  const handleDeleteShift = async (shift: ProfileWorkLog) => {
    const dateFormatted = new Date(shift.date).toLocaleDateString("es-CO", {
      timeZone: "UTC",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const confirmDelete = window.confirm(
      `¿Estás seguro de eliminar el turno del día ${dateFormatted} (${shift.shiftType})? Esta acción no se puede deshacer.`
    );
    if (!confirmDelete) return;

    setDeletingId(shift.id);
    try {
      const res = await fetch(`/api/work-logs/${shift.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Ocurrió un error al eliminar el turno, intenta de nuevo");
      }

      toast.success("¡Turno eliminado exitosamente!");
      await fetchProfile();
      if (onDataChanged) {
        onDataChanged();
      }
    } catch (err) {
      const msg = toUserErrorMessage(err);
      toast.error(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const emp = data?.employee;
  const metrics = data?.metrics;
  const workLogs = emp?.workLogs || [];

  const hourlyRate = emp?.baseSalary ? emp.baseSalary / 210 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-5">
      <div {...dialogA11y.dialogProps} className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-5xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
        {/* Cabecera Corporativa 360 */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-orange-600 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shrink-0">
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 id={dialogA11y.titleId} className="text-sm sm:text-base font-bold text-white tracking-wide truncate">
                  Perfil 360°
                </h2>
                {emp?.role && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                      emp.role === "COACH_PRO"
                        ? "bg-amber-400 text-slate-950"
                        : "bg-purple-500 text-white"
                    }`}
                  >
                    {emp.role}
                  </span>
                )}
                {emp?.isActive === false && (
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-red-500 text-white shrink-0">
                    INACTIVO
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {emp ? `${emp.name} • CC ${emp.documentNumber}` : "Cargando datos..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {emp && (
              <button
                type="button"
                onClick={() => {
                  onEditEmployee({
                    ...emp,
                    email: emp.user?.email || null,
                  });
                }}
                className="px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-400 hover:text-amber-300 rounded-lg text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Editar Empleado</span>
                <span className="sm:hidden">Editar</span>
              </button>
            )}

            <button aria-label="Cerrar"
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer"
            >
              <X aria-hidden="true" className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Contenido Desplazable */}
        <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              <p className="text-xs font-semibold">Cargando expediente completo del colaborador...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          ) : !emp ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No se encontraron datos para este colaborador.
            </div>
          ) : (
            <>
              {/* Tarjetas de Resumen Gerencial 360 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Horas</span>
                    <Clock className="w-4 h-4 text-sky-600" />
                  </div>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {metrics?.totalHoursWorked ?? 0}{" "}
                    <span className="text-xs font-semibold text-slate-400">hrs</span>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">En todos los turnos registrados</p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Extras y Festivos</span>
                    <Sparkles className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-2xl font-black text-amber-600 mt-1">
                    {Math.round(((metrics?.totalOvertimeHours ?? 0) + (metrics?.totalHolidayHours ?? 0)) * 100) / 100}{" "}
                    <span className="text-xs font-semibold text-slate-400">hrs</span>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    HED: {metrics?.totalOvertimeHours ?? 0}h • Festivo: {metrics?.totalHolidayHours ?? 0}h
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Liquidado</span>
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-emerald-600 mt-1 font-mono">
                    ${(metrics?.totalPayment ?? 0).toLocaleString("es-CO")}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Turnos suplementarios calculados</p>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Turnos Totales</span>
                    <Calendar className="w-4 h-4 text-purple-600" />
                  </div>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {metrics?.shiftsCount ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Jornadas registradas en el sistema</p>
                </div>
              </div>

              {/* Ficha de Información Personal y Laboral */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-500" />
                    <span>Ficha de Identificación y Condiciones Laborales</span>
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400">
                    Divisor Legal 210 hrs/mes
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Cédula:</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">
                      {emp.documentNumber || "No registrada"}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Correo de Acceso:</span>
                    <span className="font-medium text-slate-800 break-all">
                      {emp.user?.email || "Sin usuario vinculado"}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Salario Base Mensual:</span>
                    <span className="font-mono font-bold text-emerald-700 text-sm">
                      ${emp.baseSalary.toLocaleString("es-CO")} COP
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">
                      (${hourlyRate.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/hr)
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 font-semibold block text-[11px]">Sede Base:</span>
                    <span className="font-bold text-slate-900">
                      {emp.location?.name || "Sin sede asignada"}
                    </span>
                    {emp.location?.costCenterCode && (
                      <span className="text-[10px] text-slate-500 block">
                        Centro Costo: {emp.location.costCenterCode}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Historial Completo de Turnos del Colaborador */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-slate-600" />
                    <span>Historial de Turnos ({workLogs.length})</span>
                  </h3>
                  <span className="hidden sm:inline text-[11px] text-slate-400">
                    Edita horarios o elimina registros directamente desde esta tabla
                  </span>
                </div>

                {workLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                    Este colaborador aún no cuenta con turnos registrados.
                  </div>
                ) : (
                  <>
                  <div className="sm:hidden divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                    {workLogs.map((log) => {
                      const dateStr = new Date(log.date).toLocaleDateString("es-CO", {
                        timeZone: "UTC",
                        weekday: "short",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });

                      return (
                        <article key={log.id} className="space-y-3 p-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900">{dateStr}</p>
                              <p className="text-sm font-bold text-slate-800">{log.shiftType}</p>
                              <p className="wrap-break-word text-[11px] font-mono text-slate-600">
                                {log.shiftType === "DESCANSO"
                                  ? "Descanso de Ley"
                                  : log.startTime2
                                    ? `${log.startTime1}-${log.endTime1} / ${log.startTime2}-${log.endTime2}`
                                    : `${log.startTime1}-${log.endTime1}`}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-[10px] font-bold uppercase text-slate-500">Liquidado</p>
                              <p className="font-mono text-sm font-black text-slate-900">
                                ${log.totalPayment.toLocaleString("es-CO")}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                            <div>
                              <p className="text-[10px] font-semibold text-slate-500">Horas</p>
                              <p className="font-bold text-slate-800">{log.hoursWorked} hrs</p>
                            </div>
                            <div>
                              <p className="text-[10px] font-semibold text-slate-500">Festivo</p>
                              <p className="font-bold text-slate-800">{log.isHoliday ? "Sí" : "No"}</p>
                            </div>
                            <div className="col-span-2 min-w-0">
                              <p className="text-[10px] font-semibold text-slate-500">Sede · Auditado por</p>
                              <p className="wrap-break-word text-slate-700">
                                {log.location?.name || "Sin sede"} · {log.updatedBy || log.authorizedBy || "-"}
                              </p>
                            </div>
                          </div>

                          <div className="flex min-h-11 items-center justify-between gap-2">
                            {log.isClosed ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                                <Lock className="h-3.5 w-3.5" /> Quincena cerrada
                              </span>
                            ) : (
                              <div className="ml-auto flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onEditWorkLog(log, emp)}
                                  title="Editar turno"
                                  aria-label="Editar turno"
                                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteShift(log)}
                                  disabled={deletingId === log.id}
                                  title="Eliminar turno"
                                  aria-label="Eliminar turno"
                                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                                >
                                  {deletingId === log.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="hidden sm:block overflow-x-auto border border-slate-200 rounded-xl shadow-xs">
                    <table className="w-full text-left text-xs text-slate-600 whitespace-nowrap">
                      <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[10px] font-bold border-b border-slate-700">
                        <tr>
                          <th className="py-3 px-3.5">Fecha</th>
                          <th className="py-3 px-3">Turno</th>
                          <th className="py-3 px-3 hidden sm:table-cell">Sede</th>
                          <th className="py-3 px-3 hidden md:table-cell">Horario</th>
                          <th className="py-3 px-3 text-right">Horas</th>
                          <th className="py-3 px-3 text-center hidden sm:table-cell">Festivo</th>
                          <th className="py-3 px-3 text-right">Liquidado</th>
                          <th className="py-3 px-3 hidden lg:table-cell">Auditado Por</th>
                          <th className="py-3 px-3 text-center">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium bg-white">
                        {workLogs.map((log) => {
                          const dateObj = new Date(log.date);
                          const dateStr = dateObj.toLocaleDateString("es-CO", {
                            timeZone: "UTC",
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          });

                          return (
                            <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3.5 whitespace-nowrap font-medium text-slate-900">
                                {dateStr}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">
                                  {log.shiftType}
                                </span>
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 hidden sm:table-cell">
                                {log.location?.name || "Sin sede"}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600 hidden md:table-cell">
                                {log.shiftType === "DESCANSO" ? (
                                  <span className="text-slate-400">Descanso de Ley</span>
                                ) : log.startTime2 ? (
                                  `${log.startTime1}-${log.endTime1} / ${log.startTime2}-${log.endTime2}`
                                ) : (
                                  `${log.startTime1}-${log.endTime1}`
                                )}
                              </td>

                              <td className="py-2.5 px-3 text-right whitespace-nowrap font-bold text-slate-900">
                                {log.hoursWorked} hrs
                              </td>

                              <td className="py-2.5 px-3 text-center whitespace-nowrap hidden sm:table-cell">
                                {log.isHoliday ? (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                    FESTIVO
                                  </span>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>

                              <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono font-bold text-slate-900">
                                ${log.totalPayment.toLocaleString("es-CO")}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap text-[10px] text-slate-500 hidden lg:table-cell">
                                {log.updatedBy || log.authorizedBy || "-"}
                              </td>

                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                {log.isClosed ? (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 rounded text-[10px] font-bold border border-amber-200 cursor-not-allowed"
                                    title="Quincena cerrada: este turno está bloqueado contra modificaciones"
                                  >
                                    <Lock className="w-3 h-3 text-amber-600" />
                                    <span>Quincena cerrada</span>
                                  </span>
                                ) : (
                                  <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onEditWorkLog(log, emp)}
                                    title="Editar turno"
                                    className="p-1 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteShift(log)}
                                    disabled={deletingId === log.id}
                                    title="Eliminar turno"
                                    className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {deletingId === log.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
