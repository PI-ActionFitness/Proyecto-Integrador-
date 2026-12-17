"use client";

import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/ToastProvider";
import { toUserErrorMessage } from "@/lib/user-error-message";
import type { PayrollNotice } from "./PayrollNotification";
import {
  computePayrollRows,
  computePayrollTotals,
  filterLogsByQuincena,
  getQuincenaLabel,
  type PeriodClosedInfo,
  type PeriodStatus,
  type QuincenaEmployee,
  type QuincenaPeriod,
  type QuincenaWorkLog,
} from "./quincenal-calculations";

// Estado, carga de datos y acciones de cierre/pago de la liquidación quincenal.
export function useQuincenaPayroll(
  initialEmployees: QuincenaEmployee[],
  initialMonth: number,
  initialYear: number,
) {
  const toast = useToast();
  const [selectedPeriod, setSelectedPeriod] =
    useState<QuincenaPeriod>("QUINCENA_1");
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);

  const [employees, setEmployees] =
    useState<QuincenaEmployee[]>(initialEmployees);
  const [workLogs, setWorkLogs] = useState<QuincenaWorkLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isClosed, setIsClosed] = useState<boolean>(false);
  const [periodStatus, setPeriodStatus] = useState<PeriodStatus>("EN_CURSO");
  const [periodId, setPeriodId] = useState<string | null>(null);
  const [closedInfo, setClosedInfo] = useState<PeriodClosedInfo | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [notification, setNotification] = useState<PayrollNotice | null>(null);

  const quincenaLabel = getQuincenaLabel(
    selectedPeriod,
    selectedMonth,
    selectedYear,
  );

  // Cargar datos de turnos y estado de la quincena
  const fetchQuincenaData = async () => {
    setLoading(true);
    setNotification(null);
    try {
      // 1. Obtener estado de cierre de la quincena
      const statusRes = await fetch(
        `/api/admin/close-period?year=${selectedYear}&month=${selectedMonth}&periodType=${selectedPeriod}`,
      );
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setIsClosed(Boolean(statusData.isClosed));
        setPeriodStatus(
          statusData.status || (statusData.isClosed ? "CERRADA" : "EN_CURSO"),
        );
        setPeriodId(statusData.id || statusData.periodCode);
        setClosedInfo({
          closedAt: statusData.closedAt,
          closedByEmail: statusData.closedByEmail,
          periodCode: statusData.periodCode,
          reopenedAt: statusData.reopenedAt,
          reopenedByEmail: statusData.reopenedByEmail,
          paidAt: statusData.paidAt,
          paidByEmail: statusData.paidByEmail,
        });
      }

      // 2. Obtener empleados actualizados
      const empRes = await fetch("/api/employees");
      if (empRes.ok) {
        const empData = await empRes.json();
        setEmployees(empData);
      }

      // 3. Obtener todos los turnos y quedarse con los de esta quincena
      const logsRes = await fetch("/api/work-logs");
      if (logsRes.ok) {
        const allLogs: QuincenaWorkLog[] = await logsRes.json();
        setWorkLogs(
          filterLogsByQuincena(
            allLogs,
            selectedPeriod,
            selectedMonth,
            selectedYear,
          ),
        );
      }
    } catch (err) {
      console.error("Error fetching quincena data:", err);
      setNotification({
        type: "error",
        message: "Error al cargar la nómina de la quincena",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuincenaData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se conserva el disparo original por periodo
  }, [selectedPeriod, selectedMonth, selectedYear]);

  // Manejar Cierre / Reapertura de la Quincena
  const handleToggleCloseQuincena = async () => {
    if (periodStatus === "PAGADA") {
      alert(
        "Esta quincena ya está en estado PAGADA y es inmutable. No se puede reabrir.",
      );
      return;
    }

    const action = isClosed ? "REOPEN" : "CLOSE";
    const confirmMsg = isClosed
      ? `¿Estás seguro de REABRIR la ${quincenaLabel}? Los coordinadores y empleados podrán volver a modificar turnos.`
      : `¿Estás seguro de CERRAR y ARCHIVAR la ${quincenaLabel}? Todos los registros quedarán bloqueados y protegidos contra edición o eliminación.`;

    if (!confirm(confirmMsg)) return;

    setActionLoading(true);
    setNotification(null);

    try {
      const res = await fetch("/api/admin/close-period", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: selectedYear,
          month: selectedMonth,
          periodType: selectedPeriod,
          action,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(
          resData.error ||
            "Ocurrió un error al cambiar el estado de la quincena, intenta de nuevo",
        );
      }

      setIsClosed(action === "CLOSE");
      toast.success(
        action === "CLOSE"
          ? "¡Quincena cerrada exitosamente!"
          : "¡Quincena reabierta exitosamente!",
      );
      setNotification({
        type: "success",
        message:
          resData.message || `Estado de la quincena actualizado correctamente.`,
      });
      fetchQuincenaData();
    } catch (err) {
      const msg = toUserErrorMessage(err);
      setNotification({ type: "error", message: msg });
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Manejar Pago Definitivo de la Quincena (CERRADA -> PAGADA)
  const handleMarkAsPaid = async () => {
    if (periodStatus !== "CERRADA") {
      alert(
        "Solo se pueden marcar como pagadas las quincenas que ya han sido cerradas.",
      );
      return;
    }

    const confirmMsg = `¿Estás seguro de marcar la ${quincenaLabel} como PAGADA?\n\n⚠️ ATENCIÓN:\n• Esta acción es DEFINITIVA y congela la nómina.\n• El estado pasará a: ✅ Pagada (Inmutable).\n• Bloqueará permanentemente cualquier reapertura.`;

    if (!confirm(confirmMsg)) return;

    setActionLoading(true);
    setNotification(null);

    try {
      const targetId =
        periodId ||
        `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${selectedPeriod === "QUINCENA_2" ? "Q2" : "Q1"}`;
      const res = await fetch(`/api/payroll-periods/${targetId}/pay`, {
        method: "POST",
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(
          resData.error ||
            "Ocurrió un error al marcar la quincena como pagada, intenta de nuevo",
        );
      }

      toast.success("¡Quincena marcada como pagada e inmutable!");
      setNotification({
        type: "success",
        message: resData.message || "Quincena marcada como PAGADA e inmutable.",
      });
      fetchQuincenaData();
    } catch (err) {
      const msg = toUserErrorMessage(err);
      setNotification({ type: "error", message: msg });
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const payrollRows = useMemo(
    () => computePayrollRows(employees, workLogs, selectedYear),
    [employees, workLogs, selectedYear],
  );
  const totals = useMemo(
    () => computePayrollTotals(payrollRows),
    [payrollRows],
  );

  return {
    selectedPeriod,
    setSelectedPeriod,
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    quincenaLabel,
    workLogs,
    loading,
    isClosed,
    periodStatus,
    closedInfo,
    actionLoading,
    notification,
    payrollRows,
    totals,
    handleToggleCloseQuincena,
    handleMarkAsPaid,
  };
}
