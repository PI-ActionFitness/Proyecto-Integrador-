"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Calendar,
  MapPin,
  Search,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Loader2,
  Lock,
} from "lucide-react";
import {
  EmployeeFortnightStatusItem,
  EmployeesShiftStatusData,
  FortnightPeriod,
  FortnightStatus,
  getColombiaDate,
  toColombiaIsoDate,
} from "@/lib/fortnight-status";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
import { EmployeeFortnightDetailModal } from "@/components/EmployeeFortnightDetailModal";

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

const STATUS_BADGE: Record<
  FortnightStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  AL_DIA: {
    label: "Al día",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: <CheckCircle2 className="w-3 h-3 text-emerald-600" />,
  },
  PENDIENTE: {
    label: "Pendiente",
    className: "bg-red-100 text-red-800 border-red-200",
    icon: <AlertTriangle className="w-3 h-3 text-red-600" />,
  },
  PROXIMA: {
    label: "Próxima",
    className: "bg-slate-100 text-slate-700 border-slate-200",
    icon: <Clock className="w-3 h-3 text-slate-500" />,
  },
};

const ROLE_BADGE: Record<string, string> = {
  COACH: "bg-blue-50 text-blue-700 border-blue-200",
  COACH_PRO: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ASEADOR: "bg-teal-50 text-teal-700 border-teal-200",
  ASESOR: "bg-amber-50 text-amber-800 border-amber-200",
};

interface LocationOption {
  id: string;
  name: string;
  costCenterCode: string;
  isActive?: boolean;
}

interface EmployeeFortnightStatusPanelProps {
  refreshTrigger?: number;
  onSelectMissingDay: (employeeId: string, dateIso: string) => void;
  onDataChanged?: () => void;
}

export function EmployeeFortnightStatusPanel({
  refreshTrigger = 0,
  onSelectMissingDay,
  onDataChanged,
}: EmployeeFortnightStatusPanelProps) {
  const now = useMemo(() => getColombiaDate(), []);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedPeriod, setSelectedPeriod] = useState<FortnightPeriod>(
    now.getDate() <= 15 ? "Q1" : "Q2"
  );
  const [selectedLocationId, setSelectedLocationId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [statusData, setStatusData] = useState<EmployeesShiftStatusData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/locations?activeOnly=true")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLocations(data.filter((loc: LocationOption) => loc.isActive !== false));
        }
      })
      .catch((err) => console.error("Error cargando sedes:", err));
  }, []);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        year: String(selectedYear),
        month: String(selectedMonth),
        period: selectedPeriod,
      });
      if (selectedLocationId && selectedLocationId !== "ALL") {
        params.set("locationId", selectedLocationId);
      }

      const res = await fetch(`/api/admin/employees-shift-status?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: EmployeesShiftStatusData;
        error?: string;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || "No se pudo consultar el estado de turnos.");
      }

      setStatusData(json.data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando estado de turnos.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth, selectedPeriod, selectedLocationId]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus, refreshTrigger]);

  const filteredEmployees = useMemo(() => {
    const list = statusData?.employees || [];
    const q = normalizeSearchText(searchQuery.trim());
    if (!q) return list;
    return list.filter(
      (emp) =>
        normalizeSearchText(emp.name).includes(q) ||
        normalizeSearchText(emp.documentNumber).includes(q)
    );
  }, [statusData, searchQuery]);

  const activeModalEmployee: EmployeeFortnightStatusItem | null = useMemo(() => {
    if (!selectedEmployeeId || !statusData) return null;
    return statusData.employees.find((e) => e.employeeId === selectedEmployeeId) || null;
  }, [selectedEmployeeId, statusData]);

  const years = useMemo(() => {
    const current = now.getFullYear();
    return [current - 1, current, current + 1];
  }, [now]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      {/* Encabezado */}
      <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide">
              Estado de Turnos por Empleado
            </h2>
            <p className="text-[11px] text-slate-500">
              Control quincenal de días registrados y pendientes por colaborador
            </p>
          </div>
        </div>

        {statusData && (
          <div className="text-[11px] font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            Rango: <strong className="text-slate-800">{statusData.fortnightStart}</strong> a{" "}
            <strong className="text-slate-800">{statusData.fortnightEnd}</strong>
          </div>
        )}
      </div>

      {/* Controles de Filtro */}
      <div className="p-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        {/* Mes y Año */}
        <div className="lg:col-span-3 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            aria-label="Seleccionar mes"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer flex-1"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Seleccionar año"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Quincena */}
        <div className="lg:col-span-3 flex items-center bg-white border border-slate-300 rounded-xl p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setSelectedPeriod("Q1")}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedPeriod === "Q1"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Q1 (01-15)
          </button>
          <button
            type="button"
            onClick={() => setSelectedPeriod("Q2")}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedPeriod === "Q2"
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Q2 (16-fin)
          </button>
        </div>

        {/* Sede */}
        <div className="lg:col-span-3 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <select
            aria-label="Filtrar por sede"
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full truncate"
          >
            <option value="ALL">Todas las sedes</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Búsqueda por nombre o cédula */}
        <div className="lg:col-span-3 flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            aria-label="Buscar por nombre o cédula"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Nombre o cédula..."
            className="bg-transparent text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none w-full"
          />
        </div>
      </div>

      {/* Cuerpo de la Tabla */}
      {loading ? (
        <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
          <p className="text-xs font-semibold">Cargando estado quincenal...</p>
        </div>
      ) : error ? (
        <div className="p-6 text-center text-xs text-red-700 bg-red-50">
          <p className="font-bold">{error}</p>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-slate-700">
            No se encontraron colaboradores
          </p>
          <p className="text-xs text-slate-500">
            No hay empleados activos para la sede o búsqueda seleccionada.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Nombre</th>
                <th className="py-3 px-3">Rol</th>
                <th className="py-3 px-3">Sede</th>
                <th className="py-3 px-3 text-center">Turnos registrados</th>
                <th className="py-3 px-3 text-center">Días faltantes</th>
                <th className="py-3 px-3 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredEmployees.map((emp) => {
                const statusInfo = STATUS_BADGE[emp.status];
                const roleClass =
                  ROLE_BADGE[emp.role] || "bg-slate-100 text-slate-700 border-slate-200";

                return (
                  <tr
                    key={emp.employeeId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{emp.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        C.C. {emp.documentNumber}
                      </p>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-black border ${roleClass}`}
                      >
                        {emp.role}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-slate-600 font-medium">
                      {emp.locationName || "Sin sede"}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-800">
                      {emp.registeredWorkdays}
                      {emp.registeredRestDays > 0 && (
                        <span className="text-[10px] text-slate-400 font-sans ml-1">
                          (+{emp.registeredRestDays} desc.)
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      {emp.status === "PROXIMA" ? (
                        <span className="text-slate-400 font-mono">—</span>
                      ) : emp.missingCount === 0 ? (
                        <span className="font-mono font-bold text-emerald-600">0</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-black bg-red-50 text-red-700 border border-red-200 font-mono">
                          {emp.missingCount}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center">
                      {statusData?.isPeriodClosed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border bg-slate-100 text-slate-700 border-slate-300">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Cerrada · {emp.missingCount} faltantes históricos
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${statusInfo.className}`}
                        >
                          {statusInfo.icon}
                          <span>{statusInfo.label}</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEmployeeId(emp.employeeId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver turnos</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de detalle calendario por empleado */}
      <EmployeeFortnightDetailModal
        isOpen={Boolean(activeModalEmployee)}
        onClose={() => setSelectedEmployeeId(null)}
        employee={activeModalEmployee}
        year={selectedYear}
        month={selectedMonth}
        period={selectedPeriod}
        today={statusData?.today || toColombiaIsoDate(new Date())}
        isPeriodClosed={Boolean(statusData?.isPeriodClosed)}
        locations={locations}
        onSelectMissingDay={onSelectMissingDay}
        onDataChanged={() => {
          void fetchStatus();
          onDataChanged?.();
        }}
      />
    </div>
  );
}
