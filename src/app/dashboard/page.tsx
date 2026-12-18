"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CURRENT_TENANT } from "@/lib/tenant";
import { useSession } from "next-auth/react";
import { Employee, WorkLog } from "@/types/payroll";
import { WorkLogForm } from "@/components/worklog";
import { EmployeeFortnightStatusPanel } from "@/components/EmployeeFortnightStatusPanel";
import { EmployeeFortnightView } from "@/components/EmployeeFortnightView";
import {
  EmployeeShiftHistoryModal,
  EmployeePeriodFilter,
} from "@/components/EmployeeShiftHistoryModal";
import { NewEmployeeModal } from "@/components/NewEmployeeModal";
import { PaySlipModal } from "@/components/payslip";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import {
  computeEmployeeFortnightMetrics,
  getColombiaDate,
  getFortnightBounds,
  pad2,
  toColombiaIsoDate,
  toIsoDateUTC,
} from "@/lib/fortnight-status";
import { ShiftTypeValue } from "@/lib/constants";
import {
  UserPlus,
  Clock,
  DollarSign,
  ReceiptText,
  KeyRound,
  Loader2,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Briefcase,
} from "lucide-react";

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

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [, setLoading] = useState(true);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isMyPaySlipOpen, setIsMyPaySlipOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [statusRefreshKey, setStatusRefreshKey] = useState(0);
  const [formPrefill, setFormPrefill] = useState<{
    employeeId: string;
    date: string;
    key: number;
  } | null>(null);
  const formSectionRef = useRef<HTMLDivElement>(null);

  // Selector de período para vista EMPLOYEE (por defecto: quincena actual en hora Colombia)
  const bogotaNow = useMemo(() => getColombiaDate(), []);
  const [empYear, setEmpYear] = useState<number>(bogotaNow.getFullYear());
  const [empMonth, setEmpMonth] = useState<number>(bogotaNow.getMonth() + 1);
  const [empPeriod, setEmpPeriod] = useState<EmployeePeriodFilter>(
    bogotaNow.getDate() <= 15 ? "Q1" : "Q2"
  );

  const handleLogMutation = () => {
    void fetchLogs();
    setStatusRefreshKey((prev) => prev + 1);
  };

  const handleSelectMissingDay = (employeeId: string, dateIso: string) => {
    setFormPrefill({ employeeId, date: dateIso, key: Date.now() });
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Redirección inmediata si el usuario no está autenticado
  useEffect(() => {
    if (status === "unauthenticated") {
      setEmployees([]);
      setLogs([]);
      router.replace("/login");
    }
  }, [status, router]);

  const fetchEmployees = async () => {
    try {
      const res = await fetch("/api/employees");
      const data = await res.json();
      if (Array.isArray(data)) {
        setEmployees(data);
      }
    } catch (err) {
      console.error("Error al cargar empleados:", err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/work-logs");
      const data = await res.json();
      if (Array.isArray(data)) {
        setLogs(data);
      }
    } catch (err) {
      console.error("Error al cargar registros:", err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchEmployees(), fetchLogs()]);
    setLoading(false);
  };

  useEffect(() => {
    if (status === "authenticated" && session) {
      loadData();
    } else if (status === "unauthenticated") {
      setEmployees([]);
      setLogs([]);
    }
  }, [status, session]);

  // Perfil del empleado actual de forma segura (sin fallbacks inseguros a otros empleados)
  const myEmployeeProfile = user?.employeeId
    ? employees.find((e) => e.id === user.employeeId) || null
    : null;

  const empPeriodLogs = useMemo(() => {
    return logs.filter((log) => {
      const iso = toIsoDateUTC(log.date);
      const [yStr, mStr, dStr] = iso.split("-");
      if (Number(yStr) !== empYear || Number(mStr) !== empMonth) return false;
      const day = Number(dStr);
      if (empPeriod === "Q1") return day >= 1 && day <= 15;
      if (empPeriod === "Q2") return day >= 16;
      return true;
    });
  }, [logs, empYear, empMonth, empPeriod]);

  const empTodayIso = useMemo(() => toColombiaIsoDate(new Date()), []);
  const empCreatedAtIso = myEmployeeProfile?.createdAt
    ? toColombiaIsoDate(myEmployeeProfile.createdAt)
    : undefined;

  const empPeriodMetrics = useMemo(() => {
    const allDates =
      empPeriod === "Q1" || empPeriod === "Q2"
        ? getFortnightBounds(empYear, empMonth, empPeriod).allDates
        : Array.from(
            { length: new Date(Date.UTC(empYear, empMonth, 0)).getUTCDate() },
            (_, idx) => `${empYear}-${pad2(empMonth)}-${pad2(idx + 1)}`
          );

    const normalized = empPeriodLogs.map((log) => ({
      id: log.id,
      employeeId: log.employeeId,
      date: toIsoDateUTC(log.date),
      shiftType: log.shiftType as ShiftTypeValue,
      startTime1: log.startTime1,
      endTime1: log.endTime1,
      startTime2: log.startTime2 ?? null,
      endTime2: log.endTime2 ?? null,
      hoursWorked: log.hoursWorked,
      totalPayment: log.totalPayment,
      isHoliday: log.isHoliday,
      isClosed: Boolean(log.isClosed),
      locationId: log.locationId ?? null,
      locationName: log.location?.name ?? null,
      costCenterCode: log.location?.costCenterCode ?? null,
    }));

    return computeEmployeeFortnightMetrics(
      allDates,
      empTodayIso,
      normalized,
      empCreatedAtIso
    );
  }, [empPeriodLogs, empYear, empMonth, empPeriod, empTodayIso, empCreatedAtIso]);

  const empYears = useMemo(
    () => [bogotaNow.getFullYear() - 1, bogotaNow.getFullYear(), bogotaNow.getFullYear() + 1],
    [bogotaNow]
  );

  // Si la sesión está cargando o no está autenticada, mostrar pantalla de carga limpia sin revelar datos
  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl border border-slate-800 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700">Verificando sesión activa...</p>
        </div>
      </div>
    );
  }

  const totalNomina = logs.reduce((acc, log) => acc + log.totalPayment, 0);
  const totalHoras = logs.reduce((acc, log) => acc + log.hoursWorked, 0);

  const empMonthLabel =
    MONTHS.find((m) => m.value === empMonth)?.label || `Mes ${empMonth}`;
  const empPeriodLabel =
    empPeriod === "Q1"
      ? `${empMonthLabel} ${empYear} · Q1`
      : empPeriod === "Q2"
      ? `${empMonthLabel} ${empYear} · Q2`
      : `${empMonthLabel} ${empYear} · Mes completo`;

  return (
    <main className="bg-canvas min-h-screen py-5 sm:py-8">
      <div className="page-shell min-w-0 space-y-4 sm:space-y-6">
        {/* Cabecera de la página */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-ink-3">
              {CURRENT_TENANT.name} <span aria-hidden="true">/</span> {isAdmin ? "Gerencia" : user?.name || "Colaborador"}
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink">
              {isAdmin ? "Turnos del equipo" : "Mis turnos"}
            </h1>
            <p className="text-sm text-ink-2">
              {isAdmin ? "Registra y consulta los turnos de todas las sedes." : "Registra tu turno del día y consulta lo que llevas de la quincena."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
            {/* Si es empleado, puede ver su propio desprendible y cambiar contraseña */}
            {!isAdmin && (
              <>
                {myEmployeeProfile && (
                  <button
                    type="button"
                    onClick={() => setIsMyPaySlipOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 transition-all cursor-pointer w-full sm:w-auto"
                  >
                    <ReceiptText className="w-4 h-4" />
                    <span>Ver Mi Desprendible</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition-all cursor-pointer w-full sm:w-auto"
                >
                  <KeyRound className="w-4 h-4 text-slate-600" />
                  <span>Cambiar Contraseña</span>
                </button>
              </>
            )}

            {/* Si es Admin, botón primario de Nuevo Empleado */}
            {isAdmin && (
              <button
                onClick={() => setIsEmployeeModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-md shadow-amber-500/20 transition-all cursor-pointer w-full sm:w-auto"
              >
                <UserPlus className="w-4 h-4 text-slate-950" />
                <span>Nuevo Colaborador</span>
              </button>
            )}
          </div>
        </div>

        {/* Selector de Período y 4 Tarjetas KPI para Empleado / Resumen en una franja para Admin */}
        {!isAdmin ? (
          <div className="space-y-4">
            {/* Selector de Mes/Año y Quincena */}
            <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Período visualizado:</span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-black">
                  {empPeriodLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5">
                  <select
                    aria-label="Seleccionar mes"
                    value={empMonth}
                    onChange={(e) => setEmpMonth(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Seleccionar año"
                    value={empYear}
                    onChange={(e) => setEmpYear(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
                  >
                    {empYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center bg-slate-50 border border-slate-300 rounded-xl p-1">
                  {(
                    [
                      { key: "Q1", label: "Q1 (01-15)" },
                      { key: "Q2", label: "Q2 (16-fin)" },
                      { key: "ALL", label: "Mes completo" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setEmpPeriod(opt.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        empPeriod === opt.key
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "text-slate-600 hover:bg-slate-200/70"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4 Tarjetas KPI del Período Seleccionado */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider truncate">
                    Horas del Período
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
                    {empPeriodMetrics.totalHours}{" "}
                    <span className="text-xs font-semibold text-slate-400 font-sans">hrs</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{empPeriodLabel}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider truncate">
                    Turnos Registrados
                  </p>
                  <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
                    {empPeriodMetrics.registeredWorkdays}
                    {empPeriodMetrics.registeredRestDays > 0 && (
                      <span className="text-xs font-semibold text-slate-400 font-sans ml-1">
                        (+{empPeriodMetrics.registeredRestDays} desc.)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{empPeriodLabel}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider truncate">
                    Total Devengado
                  </p>
                  <p className="text-2xl font-black text-emerald-600 mt-1 font-mono truncate">
                    ${empPeriodMetrics.totalPayment.toLocaleString("es-CO")}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{empPeriodLabel}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5" />
                </div>
              </div>

              <div
                className={`p-4 rounded-2xl border shadow-sm flex items-center justify-between gap-3 ${
                  empPeriodMetrics.status === "PENDIENTE"
                    ? "bg-red-50/60 border-red-200"
                    : empPeriodMetrics.status === "AL_DIA"
                    ? "bg-emerald-50/50 border-emerald-200"
                    : "bg-white border-slate-200"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider truncate">
                    Días Faltantes
                  </p>
                  <p
                    className={`text-2xl font-black mt-1 font-mono ${
                      empPeriodMetrics.status === "PENDIENTE"
                        ? "text-red-700"
                        : empPeriodMetrics.status === "AL_DIA"
                        ? "text-emerald-700"
                        : "text-slate-500"
                    }`}
                  >
                    {empPeriodMetrics.status === "PROXIMA"
                      ? "—"
                      : empPeriodMetrics.missingCount}
                  </p>
                  <p className="text-[11px] font-semibold mt-0.5 truncate text-slate-600">
                    {empPeriodMetrics.status === "PROXIMA"
                      ? "Quincena próxima"
                      : empPeriodMetrics.missingCount === 0
                      ? "Al día en el período"
                      : `${empPeriodMetrics.missingCount} por registrar`}
                  </p>
                </div>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    empPeriodMetrics.status === "PENDIENTE"
                      ? "bg-red-100 text-red-600"
                      : empPeriodMetrics.status === "AL_DIA"
                      ? "bg-emerald-100 text-emerald-600"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {empPeriodMetrics.status === "PENDIENTE" ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : empPeriodMetrics.status === "AL_DIA" ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Calendar className="w-5 h-5" />
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <dl className="grid grid-cols-1 divide-y divide-line rounded-2xl border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
              <dt className="text-sm font-medium text-ink-2">Colaboradores activos</dt>
              <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
                <span className="block truncate text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {employees.length}
                </span>
                <span className="mt-1 block truncate text-sm text-ink-2">
                  Equipo en nómina
                </span>
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
              <dt className="text-sm font-medium text-ink-2">Horas registradas</dt>
              <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
                <span className="text-2xl font-extrabold tracking-tight text-ink tabular-nums sm:text-3xl">
                  {Math.round(totalHoras * 100) / 100}
                </span>
                <span className="ml-1.5 text-sm font-medium text-ink-3">h</span>
                <span className="mt-1 block text-sm text-ink-2 tabular-nums">
                  Suma de todos los turnos
                </span>
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
              <dt className="text-sm font-medium text-ink-2">Total suplementario</dt>
              <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
                <span className="text-2xl font-extrabold tracking-tight text-money tabular-nums sm:text-3xl">
                  ${totalNomina.toLocaleString("es-CO")}
                </span>
                <span className="ml-1.5 text-sm font-medium text-ink-3">COP</span>
              </dd>
            </div>
          </dl>
        )}

        {/* Vista de Registro y Seguimiento */}
        {isAdmin ? (
          <div className="space-y-6">
            <div ref={formSectionRef}>
              <WorkLogForm
                employees={employees}
                onLogCreated={handleLogMutation}
                prefill={formPrefill}
              />
            </div>

            <EmployeeFortnightStatusPanel
              refreshTrigger={statusRefreshKey}
              onSelectMissingDay={handleSelectMissingDay}
              onDataChanged={fetchLogs}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="min-w-0 xl:col-span-5" ref={formSectionRef}>
              <WorkLogForm
                employees={employees}
                onLogCreated={fetchLogs}
                prefill={formPrefill}
              />
            </div>

            <div className="min-w-0 xl:col-span-7">
              <EmployeeFortnightView
                year={empYear}
                month={empMonth}
                period={empPeriod}
                periodLabel={empPeriodLabel}
                periodLogs={empPeriodLogs}
                employee={myEmployeeProfile}
                todayIso={empTodayIso}
                employeeCreatedAtIso={empCreatedAtIso}
                onSelectMissingDay={(dateIso) => {
                  const targetEmpId = myEmployeeProfile?.id || user?.employeeId || "";
                  if (targetEmpId) {
                    handleSelectMissingDay(targetEmpId, dateIso);
                  }
                }}
                onOpenFullHistory={() => setIsHistoryModalOpen(true)}
                onLogChanged={fetchLogs}
              />
            </div>
          </div>
        )}
      </div>

      {/* Modal para Crear Empleado (Solo Admin) */}
      {isAdmin && (
        <NewEmployeeModal
          isOpen={isEmployeeModalOpen}
          onClose={() => setIsEmployeeModalOpen(false)}
          onEmployeeCreated={() => {
            fetchEmployees();
            setStatusRefreshKey((prev) => prev + 1);
          }}
        />
      )}

      {/* Modal de Historial Completo para el Empleado */}
      {!isAdmin && (
        <EmployeeShiftHistoryModal
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          logs={logs}
          initialYear={empYear}
          initialMonth={empMonth}
          initialPeriod={empPeriod}
          onLogChanged={fetchLogs}
        />
      )}

      {/* Modal de Desprendible para el propio empleado */}
      {myEmployeeProfile && (
        <PaySlipModal
          isOpen={isMyPaySlipOpen}
          onClose={() => setIsMyPaySlipOpen(false)}
          employee={myEmployeeProfile}
          workLogs={logs}
          selectedMonth={empMonth}
          selectedYear={empYear}
        />
      )}

      {/* Modal para cambiar contraseña */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </main>
  );
}
