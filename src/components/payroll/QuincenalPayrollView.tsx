"use client";

import { PaySlipModal } from "@/components/payslip";
import { useState } from "react";
import { PayrollControls } from "./PayrollControls";
import { PayrollMetricCards } from "./PayrollMetricCards";
import { PayrollNotification } from "./PayrollNotification";
import { PayrollTable } from "./PayrollTable";
import { PeriodStatusBanner } from "./PeriodStatusBanner";
import type { QuincenaEmployee } from "./quincenal-calculations";
import { useQuincenaPayroll } from "./useQuincenaPayroll";

interface QuincenalPayrollViewProps {
  initialEmployees: QuincenaEmployee[];
  initialMonth: number;
  initialYear: number;
}

// Liquidación quincenal de toda la empresa: controles, estado del periodo, métricas y planilla.
export function QuincenalPayrollView({
  initialEmployees,
  initialMonth,
  initialYear,
}: QuincenalPayrollViewProps) {
  const {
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
  } = useQuincenaPayroll(initialEmployees, initialMonth, initialYear);

  // Modal individual de desprendible
  const [paySlipTarget, setPaySlipTarget] = useState<QuincenaEmployee | null>(
    null,
  );

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Barra de Controles y Acciones Gerenciales */}
      <PayrollControls
        quincenaLabel={quincenaLabel}
        selectedPeriod={selectedPeriod}
        setSelectedPeriod={setSelectedPeriod}
        selectedMonth={selectedMonth}
        setSelectedMonth={setSelectedMonth}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        periodStatus={periodStatus}
        isClosed={isClosed}
        actionLoading={actionLoading}
        handleMarkAsPaid={handleMarkAsPaid}
        handleToggleCloseQuincena={handleToggleCloseQuincena}
      />

      {/* Notificación de Estado */}
      {notification && <PayrollNotification notification={notification} />}

      {/* Banner de Estado de Cierre de la Quincena */}
      <PeriodStatusBanner
        periodStatus={periodStatus}
        closedInfo={closedInfo}
        workLogCount={workLogs.length}
      />

      {/* 4 Tarjetas de Métricas de Nómina Quincenal de la Empresa */}
      <PayrollMetricCards totals={totals} employeeCount={payrollRows.length} />

      {/* Tabla General de Liquidación Quincenal de Toda la Empresa */}
      <PayrollTable
        quincenaLabel={quincenaLabel}
        loading={loading}
        payrollRows={payrollRows}
        totals={totals}
        onOpenPaySlip={setPaySlipTarget}
      />

      {/* Modal de Desprendible Individual */}
      {paySlipTarget && (
        <PaySlipModal
          isOpen={Boolean(paySlipTarget)}
          onClose={() => setPaySlipTarget(null)}
          employee={paySlipTarget}
          workLogs={workLogs.filter((l) => l.employeeId === paySlipTarget.id)}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
        />
      )}
    </div>
  );
}
