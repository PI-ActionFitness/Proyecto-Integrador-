"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CURRENT_TENANT } from "@/lib/tenant";
import { useSession } from "next-auth/react";
import { Employee, WorkLog } from "@/types/payroll";
import WorkLogForm from "@/components/WorkLogForm";
import WorkLogTable from "@/components/WorkLogTable";
import NewEmployeeModal from "@/components/NewEmployeeModal";
import PaySlipModal from "@/components/PaySlipModal";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import { UserPlus, ReceiptText, ShieldAlert, KeyRound, Loader2 } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [isMyPaySlipOpen, setIsMyPaySlipOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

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

  // Si la sesión está cargando o no está autenticada, mostrar pantalla de carga limpia sin revelar datos
  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl border border-slate-800 text-center space-y-3 animate-in fade-in">
          <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700">Verificando sesión activa...</p>
        </div>
      </div>
    );
  }

  const totalNomina = logs.reduce((acc, log) => acc + log.totalPayment, 0);
  const totalHoras = logs.reduce((acc, log) => acc + log.hoursWorked, 0);

  // Perfil del empleado actual de forma segura (sin fallbacks inseguros a otros empleados)
  const myEmployeeProfile = user?.employeeId
    ? employees.find((e) => e.id === user.employeeId) || null
    : null;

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

        {/* Resumen en una sola franja */}
        <dl className="grid grid-cols-1 divide-y divide-line rounded-2xl border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">{isAdmin ? "Colaboradores activos" : "Mi cargo"}</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="block truncate text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {isAdmin ? employees.length : myEmployeeProfile?.role || "Colaborador"}
              </span>
              <span className="mt-1 block truncate text-sm text-ink-2 tabular-nums">
                {isAdmin ? "Equipo en nómina" : `C.C. ${myEmployeeProfile?.documentNumber || "sin registrar"}`}
              </span>
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">{isAdmin ? "Horas registradas" : "Mis horas"}</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="text-2xl font-extrabold tracking-tight text-ink tabular-nums sm:text-3xl">
                {Math.round(totalHoras * 100) / 100}
              </span>
              <span className="ml-1.5 text-sm font-medium text-ink-3">h</span>
              <span className="mt-1 block text-sm text-ink-2 tabular-nums">
                {isAdmin ? "Suma de todos los turnos" : `${logs.length} turnos registrados`}
              </span>
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">{isAdmin ? "Total suplementario" : "Devengado por turnos"}</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="text-2xl font-extrabold tracking-tight text-money tabular-nums sm:text-3xl">
                ${totalNomina.toLocaleString("es-CO")}
              </span>
              <span className="ml-1.5 text-sm font-medium text-ink-3">COP</span>
            </dd>
          </div>
        </dl>

        {/* Layout Principal de 2 Columnas */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="min-w-0 xl:col-span-5">
            <WorkLogForm
              employees={employees}
              onLogCreated={fetchLogs}
            />
          </div>

          <div className="min-w-0 xl:col-span-7">
            <WorkLogTable
              logs={logs}
              onLogDeleted={fetchLogs}
            />
          </div>
        </div>
      </div>

      {/* Modal para Crear Empleado (Solo Admin) */}
      {isAdmin && (
        <NewEmployeeModal
          isOpen={isEmployeeModalOpen}
          onClose={() => setIsEmployeeModalOpen(false)}
          onEmployeeCreated={() => {
            fetchEmployees();
          }}
        />
      )}

      {/* Modal de Desprendible para el propio empleado */}
      {myEmployeeProfile && (
        <PaySlipModal
          isOpen={isMyPaySlipOpen}
          onClose={() => setIsMyPaySlipOpen(false)}
          employee={myEmployeeProfile}
          workLogs={logs}
          selectedMonth={new Date().getMonth() + 1}
          selectedYear={new Date().getFullYear()}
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
