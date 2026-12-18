"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Calendar,
  Briefcase,
  FileSpreadsheet,
  FileText,
  ReceiptText,
  Search,
  X,
  UserCheck,
  Upload,
  MapPin,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Users,
  Bot,
  Loader2,
} from "lucide-react";
import { generatePayrollPDF } from "@/lib/pdf";
import { PaySlipModal } from "@/components/payslip";
import { QuincenalPayrollView } from "@/components/payroll";
import { PendingRequestsView } from "@/components/PendingRequestsView";
import { BulkEmployeeUploadModal } from "@/components/BulkEmployeeUploadModal";
import { EditEmployeeModal } from "@/components/EditEmployeeModal";
import { EditWorkLogModal } from "@/components/EditWorkLogModal";
import { EmployeeProfile360Modal } from "@/components/EmployeeProfile360Modal";
import { ExecutiveAnalyticsDashboard } from "@/components/ExecutiveAnalyticsDashboard";
import { useToast } from "@/components/ToastProvider";
import { CURRENT_TENANT } from "@/lib/tenant";
import { EmployeeMetric } from "@/types/admin";
import { useAdminConsolidated } from "@/hooks/useAdminConsolidated";
import { PayrollPeriodControlBar } from "@/components/admin/PayrollPeriodControlBar";
import { EmployeeConsolidatedTable } from "@/components/admin/EmployeeConsolidatedTable";
import { PayrollAiAuditPanel } from "@/components/admin/PayrollAiAuditPanel";
import type { EditableWorkLog } from "@/components/EditWorkLogModal";
import type { AIResponseSource, PayrollAuditAlert } from "@/infrastructure/ai/types";

type AdminView = "CONSOLIDADO_MENSUAL" | "NOMINA_QUINCENAL" | "SOLICITUDES_PENDIENTES";

const VIEW_TABS: { id: AdminView; label: string; icon: typeof Briefcase }[] = [
  { id: "CONSOLIDADO_MENSUAL", label: "Turnos y suplementario", icon: Briefcase },
  { id: "NOMINA_QUINCENAL", label: "Nómina quincenal", icon: ReceiptText },
  { id: "SOLICITUDES_PENDIENTES", label: "Solicitudes", icon: UserCheck },
];

export default function AdminPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: session, status } = useSession({
    required: true,
    onUnauthenticated() {
      router.push("/login?callbackUrl=/admin");
    },
  });

  // Hook desacoplado de consolidado
  const {
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    locations,
    selectedLocationId,
    setSelectedLocationId,
    selectedPeriod,
    setSelectedPeriod,
    searchQuery,
    setSearchQuery,
    data,
    displayData,
    loading,
    setLoading,
    pendingCount,
    activePeriodCodeType,
    currentPeriodStatus,
    isPeriodActionLoading,
    monthLabel,
    locationLabel,
    periodOptions,
    totalNominaMes,
    totalHorasMes,
    totalHorasExtrasMes,
    totalHorasFestivasMes,
    totalNominaEstimada,
    totalBasicoEstimado,
    activeEmployeesCount,
    fetchConsolidatedData,
    fetchPendingCount,
    handleToggleClosePeriod,
    handleMarkAsPaidAdmin,
    handleDeleteWorkLog,
  } = useAdminConsolidated();

  // Estados visuales y de Modals
  const [activeView, setActiveView] = useState<AdminView>("CONSOLIDADO_MENSUAL");
  const [showAnalytics, setShowAnalytics] = useState<boolean>(false);

  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeMetric["employee"] | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [paySlipEmployee, setPaySlipEmployee] = useState<EmployeeMetric | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeMetric["employee"] | null>(null);
  const [editingWorkLog, setEditingWorkLog] = useState<{
    log: EditableWorkLog;
    employee: EmployeeMetric["employee"];
  } | null>(null);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState<boolean>(false);
  const [aiAuditAlerts, setAiAuditAlerts] = useState<PayrollAuditAlert[] | null>(null);
  const [aiAuditSource, setAiAuditSource] = useState<AIResponseSource | undefined>(undefined);
  const [aiAuditError, setAiAuditError] = useState<string | null>(null);
  const [isAuditingAI, setIsAuditingAI] = useState<boolean>(false);

  const employeeNameMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const row of data) {
      map[row.employee.id] = row.employee.name;
    }
    return map;
  }, [data]);

  const handleRunAiAudit = async () => {
    setIsAuditingAI(true);
    setAiAuditError(null);
    try {
      const res = await fetch("/api/ai/audit-period", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth,
          period: selectedPeriod,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PayrollAuditAlert[];
        source?: AIResponseSource;
        error?: string;
      };
      if (!res.ok || !json.success || !Array.isArray(json.data)) {
        throw new Error(json.error || "La IA no respondió a tiempo. Intenta de nuevo.");
      }
      setAiAuditAlerts(json.data);
      setAiAuditSource(json.source);
      toast.success(`Auditoría completada: ${json.data.length} hallazgo(s) detectado(s).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "La IA no respondió a tiempo. Intenta de nuevo.";
      setAiAuditError(msg);
      toast.error(msg);
    } finally {
      setIsAuditingAI(false);
    }
  };

  // Protección de Rol ADMIN: si es EMPLEADO, redirige al login con error
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.push("/login?callbackUrl=/admin&error=AccessDenied");
    }
  }, [status, session, router]);

  // Protección total de sesión
  if (status === "loading" || !session || session?.user?.role !== "ADMIN") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">
            {status === "loading" ? "Cargando sesión..." : "Verificando permisos de Gerente..."}
          </p>
        </div>
      </div>
    );
  }

  const selectedLocationName =
    selectedLocationId === "ALL"
      ? "Todas las sedes"
      : locations.find((loc) => loc.id === selectedLocationId)?.name ?? locationLabel;

  const flattenedWorkLogs = (Array.isArray(data) ? data : []).flatMap((item) =>
    (Array.isArray(item?.workLogs) ? item.workLogs : []).map((log) => ({
      ...log,
      employee: item.employee,
    }))
  );

  const handleDownloadPDF = () => {
    if (flattenedWorkLogs.length === 0) {
      toast.error("No hay turnos registrados en este mes para generar el PDF.");
      return;
    }
    toast.success("Descargando desprendible...");
    generatePayrollPDF(flattenedWorkLogs, monthLabel, locationLabel);
  };

  return (
    <main className="bg-canvas min-h-screen py-5 sm:py-8">
      <div className="page-shell min-w-0 space-y-4 sm:space-y-6">
        {/* Barra Superior de Control y Exportación */}
        <div className="flex flex-col gap-4 w-full min-w-0">
          <div className="min-w-0">
            <p className="text-sm text-ink-3">
              {CURRENT_TENANT.name} <span aria-hidden="true">/</span> {selectedLocationName}
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink">Nómina y equipo</h1>
            <p className="text-sm text-ink-2">{monthLabel}</p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full">
            {/* Barra de Búsqueda por Nombre o Cédula */}
            <div className="relative flex items-center bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-300 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all w-full sm:w-60 md:w-64">
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-1.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre o cédula..."
                className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-0.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors shrink-0 ml-1 cursor-pointer"
                  title="Borrar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Selector Compacto Unificado de Período (Mes + Año + Quincena) */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300 w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-amber-500 ml-1.5 shrink-0" />
              <select
                value={`${selectedYear}-${selectedMonth}-${selectedPeriod}`}
                onChange={(e) => {
                  const parts = e.target.value.split("-");
                  if (parts.length === 3) {
                    setSelectedYear(Number(parts[0]));
                    setSelectedMonth(Number(parts[1]));
                    setSelectedPeriod(parts[2] as "ALL" | "Q1" | "Q2");
                  }
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full sm:w-auto"
              >
                {periodOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro Multi-Sede Barranquilla */}
            <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-300 w-full sm:w-auto">
              <MapPin className="w-4 h-4 text-slate-400 ml-1.5 shrink-0" />
              <select
                value={selectedLocationId}
                onChange={(e) => {
                  setSelectedLocationId(e.target.value);
                  setLoading(true);
                }}
                className="bg-transparent px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer w-full sm:max-w-[160px] truncate"
              >
                <option value="ALL">Todas las Sedes</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Botones de Acción */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <Link
                href="/admin/locations"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-800 rounded-xl text-xs font-bold border border-slate-300 shadow-xs transition-all cursor-pointer col-span-2 sm:col-span-1"
                title="Administrar sedes y centros de costos de la empresa"
              >
                <MapPin className="w-4 h-4 text-amber-500" />
                <span>Gestionar sedes</span>
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer col-span-2 sm:col-span-1"
                title="Ir a la vista de estado de turnos por empleado"
              >
                <Users className="w-4 h-4 text-amber-400" />
                <span>Ver estado de turnos por empleado</span>
              </Link>

              <a
                href={`/api/export?month=${selectedMonth}&year=${selectedYear}&locationId=${selectedLocationId}&period=${selectedPeriod}`}
                download
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer col-span-2 sm:col-span-1"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Descargar Excel</span>
              </a>

              <button
                onClick={handleDownloadPDF}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 transition-all cursor-pointer"
                title="Descargar PDF consolidado"
              >
                <FileText className="w-4 h-4 text-slate-500" />
                <span>PDF</span>
              </button>

              {session?.user?.role === "ADMIN" && (
                <button
                  type="button"
                  onClick={() => void handleRunAiAudit()}
                  disabled={isAuditingAI}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-line-strong bg-surface hover:bg-surface-2 text-ink rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-60 col-span-2 sm:col-span-1"
                  title="Auditar nómina del período con IA antes del cierre"
                >
                  {isAuditingAI ? (
                    <Loader2 className="w-4 h-4 animate-spin text-accent" aria-hidden="true" />
                  ) : (
                    <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
                  )}
                  <span>{isAuditingAI ? "Auditando…" : "Auditar nómina con IA"}</span>
                </button>
              )}

              <button
                onClick={() => setIsBulkUploadOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
                title="Importar turnos masivamente desde Excel"
              >
                <Upload className="w-4 h-4 text-slate-950" />
                <span>Carga Masiva</span>
              </button>
            </div>
          </div>
        </div>

        {/* Franja Desacoplada de Estado de Cierre ERP */}
        <PayrollPeriodControlBar
          currentPeriodStatus={currentPeriodStatus}
          activePeriodCodeType={activePeriodCodeType}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          isPeriodActionLoading={isPeriodActionLoading}
          onToggleClosePeriod={handleToggleClosePeriod}
          onMarkAsPaid={handleMarkAsPaidAdmin}
        />

        {/* Panel de Alertas de Auditoría Pre-Cierre con IA (HU-09) */}
        {(aiAuditAlerts || aiAuditError) && (
          <PayrollAiAuditPanel
            alerts={aiAuditAlerts}
            employeeNameMap={employeeNameMap}
            periodLabel={`${monthLabel} ${selectedYear} (${selectedPeriod === "ALL" ? "Mes Completo" : selectedPeriod})`}
            source={aiAuditSource}
            error={aiAuditError}
            isRetrying={isAuditingAI}
            onRetry={() => void handleRunAiAudit()}
            onClose={() => {
              setAiAuditAlerts(null);
              setAiAuditError(null);
              setAiAuditSource(undefined);
            }}
          />
        )}

        {/* Resumen del periodo en una sola franja */}
        <dl className="grid grid-cols-1 divide-y divide-line rounded-2xl border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">Nómina estimada</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink tabular-nums">
                ${totalNominaEstimada.toLocaleString("es-CO")}
              </span>
              <span className="ml-1.5 text-sm font-medium text-ink-3">COP</span>
              <span className="mt-1 block text-sm text-ink-2 tabular-nums">
                Básico ${totalBasicoEstimado.toLocaleString("es-CO")}, suplementario{" "}
                <span className="font-semibold text-money">${totalNominaMes.toLocaleString("es-CO")}</span>
              </span>
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">Colaboradores activos</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink tabular-nums">{activeEmployeesCount}</span>
              <span className="mt-1 block text-sm text-ink-2">{displayData.length} con turnos en este periodo</span>
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 p-4 sm:block sm:p-5">
            <dt className="text-sm font-medium text-ink-2">Solicitudes de acceso</dt>
            <dd className="min-w-0 text-right sm:mt-1.5 sm:text-left">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink tabular-nums">{pendingCount}</span>
              {pendingCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setActiveView("SOLICITUDES_PENDIENTES")}
                  className="mt-1 block text-sm font-semibold text-live-ink underline-offset-2 hover:underline"
                >
                  Revisar {pendingCount === 1 ? "la solicitud" : `las ${pendingCount} solicitudes`}
                </button>
              ) : (
                <span className="mt-1 block text-sm text-ink-2">No hay solicitudes por revisar</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Pestañas de la sección */}
        <div className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-end sm:justify-between">
          <div aria-label="Vistas de nómina y equipo" className="-mb-px flex overflow-x-auto">
            {VIEW_TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveView(id)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors ${
                    isActive ? "border-live text-ink" : "border-transparent text-ink-2 hover:border-line hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                  {id === "SOLICITUDES_PENDIENTES" && pendingCount > 0 && (
                    <span className="rounded-full bg-live px-2 text-xs font-bold text-[var(--bg-brand-surface)] tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeView === "CONSOLIDADO_MENSUAL" && (
            <button
              type="button"
              onClick={() => setShowAnalytics(!showAnalytics)}
              aria-expanded={showAnalytics}
              className="mb-2 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              {showAnalytics ? "Ocultar gráficas" : "Ver gráficas"}
              {showAnalytics ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}
        </div>

        {activeView === "NOMINA_QUINCENAL" ? (
          <QuincenalPayrollView
            initialEmployees={(Array.isArray(data) ? data : []).map((d) => d?.employee).filter(Boolean)}
            initialMonth={selectedMonth}
            initialYear={selectedYear}
          />
        ) : activeView === "SOLICITUDES_PENDIENTES" ? (
          <PendingRequestsView
            onApprovalSuccess={() => {
              fetchConsolidatedData();
              fetchPendingCount();
            }}
          />
        ) : (
          <>
            {/* Panel de Analítica Colapsable con Recharts */}
            {showAnalytics && (
              <div className="duration-300">
                <ExecutiveAnalyticsDashboard
                  data={displayData || []}
                  locations={locations || []}
                  monthLabel={monthLabel}
                  selectedPeriod={selectedPeriod}
                  showOnlyCharts={true}
                />
              </div>
            )}

            {/* Tabla y Cards Desacopladas por Colaborador */}
            <EmployeeConsolidatedTable
              displayData={displayData}
              totalEmployeesCount={data.length}
              loading={loading}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery("")}
              monthLabel={monthLabel}
              totalHorasMes={totalHorasMes}
              totalHorasExtrasMes={totalHorasExtrasMes}
              totalHorasFestivasMes={totalHorasFestivasMes}
              totalNominaMes={totalNominaMes}
              onSelectEmployeeProfile={(employee) => {
                setSelectedEmployee(employee);
                setIsProfileModalOpen(true);
              }}
              onGeneratePaySlip={(item) => setPaySlipEmployee(item)}
              onEditEmployee={(employee) => setEditingEmployee(employee)}
              onEditWorkLog={(log, employee) => setEditingWorkLog({ log, employee })}
              onDeleteWorkLog={handleDeleteWorkLog}
            />
          </>
        )}
      </div>

      {/* Modals de Gestión */}
      {paySlipEmployee && (
        <PaySlipModal
          isOpen={Boolean(paySlipEmployee)}
          onClose={() => setPaySlipEmployee(null)}
          employee={paySlipEmployee.employee}
          workLogs={paySlipEmployee.workLogs}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
        />
      )}

      <BulkEmployeeUploadModal
        isOpen={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
        onSuccess={() => {
          fetchConsolidatedData();
          fetchPendingCount();
        }}
      />

      {editingEmployee && (
        <EditEmployeeModal
          isOpen={Boolean(editingEmployee)}
          onClose={() => setEditingEmployee(null)}
          onSuccess={async () => {
            setEditingEmployee(null);
            await fetchConsolidatedData();
            fetchPendingCount();
            router.refresh();
          }}
          employee={editingEmployee}
          locations={locations}
        />
      )}

      {editingWorkLog && (
        <EditWorkLogModal
          isOpen={Boolean(editingWorkLog)}
          onClose={() => setEditingWorkLog(null)}
          onSuccess={() => {
            fetchConsolidatedData();
          }}
          workLog={editingWorkLog.log}
          locations={locations}
        />
      )}

      {isProfileModalOpen && selectedEmployee && (
        <EmployeeProfile360Modal
          isOpen={isProfileModalOpen}
          onClose={() => {
            setIsProfileModalOpen(false);
            setSelectedEmployee(null);
          }}
          employee={selectedEmployee}
          employeeId={selectedEmployee.id}
          locations={locations}
          onEditEmployee={(emp) => {
            setIsProfileModalOpen(false);
            setEditingEmployee(emp);
          }}
          onEditWorkLog={(log, emp) => {
            setEditingWorkLog({ log, employee: emp });
          }}
          onDataChanged={() => {
            fetchConsolidatedData();
          }}
        />
      )}
    </main>
  );
}
