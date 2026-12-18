"use client";

import React, { useState, useEffect } from "react";
import { formatMultiplier, getSundayHolidayMultiplier } from "@/lib/legal-parameters";
import { useSession } from "next-auth/react";
import type { LocationItem, WorkLog } from "@/types/payroll";
import { Trash2, Download, Table, Calendar, ShieldCheck, Lock, Pencil } from "lucide-react";
import { EditWorkLogModal } from "./EditWorkLogModal";
import { useToast } from "@/components/ToastProvider";
import type { EditableWorkLog } from "./EditWorkLogModal";

interface WorkLogTableProps {
  logs: WorkLog[];
  onLogDeleted: () => void;
  exportHref?: string;
  title?: string;
  subtitle?: string;
  hideHeader?: boolean;
}

export function WorkLogTable({
  logs,
  onLogDeleted,
  exportHref = "/api/export",
  title,
  subtitle,
  hideHeader = false,
}: WorkLogTableProps) {
  const toast = useToast();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingLog, setEditingLog] = useState<EditableWorkLog | null>(null);
  const [locations, setLocations] = useState<LocationItem[]>([]);

  useEffect(() => {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setLocations(data);
      })
      .catch(() => {});
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("¿Deseas eliminar este registro de turno?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/work-logs/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Ocurrió un error al eliminar el registro, intenta de nuevo");
        return;
      }
      toast.success("¡Turno eliminado exitosamente!");
      onLogDeleted();
    } catch {
      toast.error("Ocurrió un error, intenta de nuevo");
    } finally {
      setDeletingId(null);
    }
  };

  const totalHoras = logs.reduce((acc, log) => acc + log.hoursWorked, 0);
  const totalNomina = logs.reduce((acc, log) => acc + log.totalPayment, 0);

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "COACH_PRO":
        return "bg-amber-100 text-amber-950 border-amber-300 font-extrabold shadow-xs";
      case "COACH":
        return "bg-purple-100 text-purple-800 border-purple-200";
      case "ASEADOR":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "ASESOR":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getShiftBadge = (shift: string) => {
    switch (shift) {
      case "AM":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "PM":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "PARTIDO":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "INTERMEDIO":
        return "bg-teal-50 text-teal-700 border-teal-200";
      case "DESCANSO":
        return "bg-slate-100 text-slate-700 border-slate-300 font-bold";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Cabecera de la Tabla */}
      {!hideHeader && (
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Table className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                {title || `Turnos Guardados (${logs.length})`}
              </h2>
              <p className="text-[11px] text-slate-400">
                {subtitle || "Historial de turnos y liquidaciones registradas"}
              </p>
            </div>
          </div>

          <a
            href={exportHref}
            download
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all w-full sm:w-auto cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar Excel</span>
          </a>
        </div>
      )}

      {logs.length === 0 ? (
        <div className="p-8 sm:p-12 text-center">
          <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No hay turnos registrados todavía</p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Completa el formulario de la izquierda para registrar el primer turno de un empleado.
          </p>
        </div>
      ) : (
        <>
          <div className="sm:hidden divide-y divide-slate-100">
            {logs.map((log) => (
              <article key={log.id} className="space-y-3 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      {new Date(log.date).toLocaleDateString("es-CO", {
                        timeZone: "UTC",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <p className="mt-0.5 break-words text-sm font-bold text-slate-900">
                      {log.employee?.name || "Sin nombre"}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500">
                      C.C. {log.employee?.documentNumber || "N/A"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Liquidado</p>
                    <p className="font-mono text-sm font-black text-slate-900">
                      ${log.totalPayment.toLocaleString("es-CO")}
                    </p>
                    <p className="text-[10px] text-slate-400">COP</p>
                  </div>
                </div>

                {log.location && (
                  <span className="inline-flex max-w-full items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-900">
                    <span className="truncate">{log.location.name} · CC {log.location.costCenterCode}</span>
                  </span>
                )}

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-slate-500">Turno y horario</p>
                    <p className="truncate font-bold text-slate-800">
                      {log.shiftType === "DESCANSO"
                        ? "Descanso"
                        : log.startTime2
                          ? `${log.startTime1}-${log.endTime1} / ${log.startTime2}-${log.endTime2}`
                          : `${log.startTime1} a ${log.endTime1}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-slate-500">Horas</p>
                    <p className="font-bold text-slate-800">{log.hoursWorked} hrs</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-slate-500">Festivo</p>
                    <p className="font-bold text-slate-800">
                      {log.shiftType === "DESCANSO" || log.hoursWorked === 0
                        ? "N/A"
                        : log.isHoliday
                          ? "Sí (1.90x)"
                          : "No"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-slate-500">Autorizado por</p>
                    <p className="truncate font-medium text-slate-700">{log.authorizedBy || "-"}</p>
                  </div>
                </div>

                <div className="flex min-h-11 items-center justify-between gap-2">
                  {log.isClosed ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800">
                      <Lock className="h-3.5 w-3.5" /> Quincena cerrada
                    </span>
                  ) : isAdmin ? (
                    <div className="ml-auto flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLog(log)}
                        title="Editar turno"
                        aria-label="Editar turno"
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(log.id)}
                        disabled={deletingId === log.id}
                        title="Eliminar turno"
                        aria-label="Eliminar turno"
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700">
                      Registrado
                    </span>
                  )}
                </div>
              </article>
            ))}
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3.5 text-xs font-bold">
              <span className="text-slate-600">{Math.round(totalHoras * 100) / 100} hrs acumuladas</span>
              <span className="text-right font-mono text-emerald-700">${totalNomina.toLocaleString("es-CO")} COP</span>
            </div>
          </div>

          <div className="hidden sm:block overflow-x-auto w-full">
          <table className="w-full min-w-[760px] text-left text-xs text-slate-600 whitespace-nowrap">
            {/* Encabezado en Gris Oscuro Profesional */}
            <thead className="bg-slate-800 text-slate-100 uppercase tracking-wider text-[11px] font-bold border-b border-slate-700">
              <tr>
                <th className="py-3.5 px-3.5">Fecha</th>
                <th className="py-3.5 px-3">Colaborador</th>
                <th className="py-3.5 px-3 hidden sm:table-cell">Turno / Horario</th>
                <th className="py-3.5 px-3 hidden md:table-cell">Autorizado Por</th>
                <th className="py-3.5 px-3 text-right">Horas</th>
                <th className="py-3.5 px-3 text-center hidden sm:table-cell">Festivo</th>
                <th className="py-3.5 px-3 text-right">Total Liquidado</th>
                <th className="py-3.5 px-3 text-center">{isAdmin ? "Acción" : "Estado"}</th>
              </tr>
            </thead>

            {/* Filas Alternas Limpias */}
            <tbody className="divide-y divide-slate-100 font-medium">
              {logs.map((log) => (
                <tr
                  key={log.id}
                  className="odd:bg-white even:bg-slate-50/60 hover:bg-amber-50/30 transition-colors"
                >
                  <td className="py-3 px-3.5 whitespace-nowrap text-slate-900 font-bold">
                    <div>
                      {new Date(log.date).toLocaleDateString("es-CO", {
                        timeZone: "UTC",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </div>
                    {log.location ? (
                      <span className="inline-flex items-center text-[9px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded mt-0.5">
                        {log.location.name} ({log.location.costCenterCode})
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-400">CC Viva (046)</span>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 text-xs">
                        {log.employee?.name || "Sin nombre"}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${getRoleBadge(
                          log.employee?.role
                        )}`}
                      >
                        {log.employee?.role || "ASESOR"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono hidden sm:block">
                      C.C. {log.employee?.documentNumber || "N/A"}
                    </p>
                    <div className="sm:hidden text-[10px] text-slate-500 font-mono mt-0.5">
                      Turno: {log.shiftType} {log.isHoliday ? "• Festivo" : ""}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap hidden sm:table-cell">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold mb-0.5 ${getShiftBadge(
                        log.shiftType
                      )}`}
                    >
                      {log.shiftType}
                    </span>
                    <p className="text-[11px] text-slate-700 font-mono">
                      {log.shiftType === "DESCANSO" ? (
                        <span className="text-slate-500 font-semibold italic">Día Libre / No Laborado</span>
                      ) : log.shiftType === "PARTIDO" ? (
                        <span>
                          {log.startTime1}-{log.endTime1} / {log.startTime2}-{log.endTime2}
                        </span>
                      ) : (
                        <span>{log.startTime1} a {log.endTime1}</span>
                      )}
                    </p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-slate-700 hidden md:table-cell">
                    <div className="flex items-center gap-1 text-[11px]">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{log.authorizedBy}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap font-bold text-slate-800">
                    {log.hoursWorked} hrs
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap hidden sm:table-cell">
                    {log.shiftType === "DESCANSO" || log.hoursWorked === 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                        N/A
                      </span>
                    ) : log.isHoliday ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        {`SÍ (${formatMultiplier(getSundayHolidayMultiplier(log.date))})`}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">NO</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap font-mono">
                    <span className="font-black text-slate-900 text-sm">
                      ${log.totalPayment.toLocaleString("es-CO")}
                    </span>
                    <span className="text-[10px] text-slate-400 ml-1">COP</span>
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    {log.isClosed ? (
                      <span
                        title="Quincena Cerrada: Este registro está bloqueado contra edición y eliminación."
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md"
                      >
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Quincena cerrada</span>
                      </span>
                    ) : isAdmin ? (
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setEditingLog(log)}
                          title="Editar turno (Gerente)"
                          className="text-slate-400 hover:text-amber-600 p-1.5 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(log.id)}
                          disabled={deletingId === log.id}
                          title="Eliminar registro"
                          className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        <span>Registrado</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>

            {/* Pie de Tabla con Totales */}
            <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
              <tr>
                <td colSpan={2} className="py-3 px-3.5 text-right uppercase text-[11px] tracking-wide sm:hidden">
                  Totales:
                </td>
                <td colSpan={4} className="py-3 px-3.5 text-right uppercase text-[11px] tracking-wide hidden sm:table-cell">
                  Totales Acumulados:
                </td>
                <td className="py-3 px-3 text-right text-slate-900 font-black">
                  {Math.round(totalHoras * 100) / 100} hrs
                </td>
                <td className="py-3 px-3 hidden sm:table-cell"></td>
                <td className="py-3 px-3 text-right text-emerald-700 text-sm font-black font-mono">
                  ${totalNomina.toLocaleString("es-CO")} COP
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          </div>
        </>
      )}

      {/* Modal de Edición de Turno para Admin */}
      {editingLog && (
        <EditWorkLogModal
          isOpen={Boolean(editingLog)}
          onClose={() => setEditingLog(null)}
          onSuccess={() => {
            onLogDeleted(); // Recarga la tabla de turnos
          }}
          workLog={editingLog}
          locations={locations}
        />
      )}
    </div>
  );
}
