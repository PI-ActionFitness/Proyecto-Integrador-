"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

import { useToast } from "@/components/ToastProvider";
import { useModalA11y } from "@/hooks/useModalA11y";
import { generateActionFitnessPaySlipPDF } from "@/lib/payslip-pdf";
import {
  getLegalParameters,
  getPeriodSundayHolidayMultiplier,
} from "@/lib/legal-parameters";
import { DeductionsColumn } from "./DeductionsColumn";
import { EarningsColumn } from "./EarningsColumn";
import { NetPayCard } from "./NetPayCard";
import { PaySlipFooter } from "./PaySlipFooter";
import { PaySlipHeader } from "./PaySlipHeader";
import {
  buildPaySlipPayload,
  buildPeriodTexts,
  computeSettlement,
  type PaySlipEmployee,
  type PaySlipLegal,
  type PaySlipWorkLog,
} from "./payslip-calculations";
import { PeriodSummary } from "./PeriodSummary";
import { usePaySlipForm } from "./usePaySlipForm";

interface PaySlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: PaySlipEmployee;
  workLogs: PaySlipWorkLog[];
  selectedMonth: number;
  selectedYear: number;
}

// Desprendible de nómina editable: devengados, deducciones, neto y descarga en PDF.
export function PaySlipModal({
  isOpen,
  onClose,
  employee,
  workLogs,
  selectedMonth,
  selectedYear,
}: PaySlipModalProps) {
  const toast = useToast();
  const form = usePaySlipForm(employee, workLogs, selectedYear);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiExplainError, setAiExplainError] = useState<string | null>(null);
  const [isExplainingAI, setIsExplainingAI] = useState<boolean>(false);

  useEffect(() => {
    setAiExplanation(null);
    setAiExplainError(null);
  }, [form.periodType, isOpen, employee.id, selectedMonth, selectedYear]);

  const handleExplainPayslip = async () => {
    setIsExplainingAI(true);
    setAiExplainError(null);
    try {
      const period = form.periodType === "QUINCENA_1"
        ? "Q1"
        : form.periodType === "QUINCENA_2" ? "Q2" : "ALL";
      const response = await fetch("/api/ai/explain-payslip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: employee.id, year: selectedYear, month: selectedMonth, period }),
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: { explanation: string };
        error?: string;
      };
      if (!response.ok || !result.success || !result.data?.explanation) {
        throw new Error(result.error || "No se pudo generar la explicación.");
      }
      setAiExplanation(result.data.explanation);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Error al explicar el desprendible.";
      setAiExplainError(message);
      toast.error(message);
    } finally {
      setIsExplainingAI(false);
    }
  };

  const dialogA11y = useModalA11y(isOpen, onClose);

  if (!isOpen) return null;

  const settlement = computeSettlement({
    baseSalary: employee.baseSalary,
    year: selectedYear,
    periodType: form.periodType,
    basicSalaryInput: form.basicSalaryInput,
    nightHoursInput: form.nightHoursInput,
    supplementaryPayInput: form.supplementaryPayInput,
    isManualSurchargeOverride: form.isManualSurchargeOverride,
    holidayPayInput: form.holidayPayInput,
    holidayHoursInput: form.holidayHoursInput,
    transportAllowance: form.transportAllowance,
    transportDays: form.transportDays,
    mobilityAllowanceInput: form.mobilityAllowanceInput,
    auxilioMonta: form.auxilioMonta,
    completarTurnoValue: form.completarTurnoValue,
    disabilityPay: form.disabilityPay,
    otherDeductions: form.otherDeductions,
  });

  // Parámetros legales del periodo: recargo dominical y auxilio de transporte del año.
  const legalYear = getLegalParameters(selectedYear);
  const legal: PaySlipLegal = {
    holidayMultiplier: getPeriodSundayHolidayMultiplier(
      selectedYear,
      selectedMonth,
    ),
    dailyTransportAllowance: legalYear.dailyTransportAllowance,
    transportAllowance: legalYear.transportAllowance,
    transportThreshold: legalYear.transportThreshold,
  };

  // Fechas formales para el documento
  const texts = buildPeriodTexts(
    form.periodType,
    selectedMonth,
    selectedYear,
    new Date(),
  );
  const { periodLabel, settlementDateStr } = texts;

  const handleDownloadPDF = () => {
    const paySlipPayload = buildPaySlipPayload({
      employee,
      filteredLogs: form.filteredLogs,
      periodType: form.periodType,
      hourlyRate: form.hourlyRate,
      texts,
      settlement,
      shiftMetrics: form.shiftMetrics,
      transportDays: form.transportDays,
      completarTurnoHours: form.completarTurnoHours,
      holidayMultiplier: legal.holidayMultiplier,
    });

    toast.success("Descargando desprendible...");
    generateActionFitnessPaySlipPDF(paySlipPayload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4">
      <div
        {...dialogA11y.dialogProps}
        className="bg-white rounded-2xl shadow-2xl w-[95vw] sm:w-full sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Cabecera del Modal Action Fitness */}
        <PaySlipHeader
          employee={employee}
          onClose={onClose}
          titleId={dialogA11y.titleId}
        />

        {/* Cuerpo del Modal */}
        <div className="p-3.5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6 flex-1 text-slate-700">
          {/* Selector de Período y Datos Base */}
          <PeriodSummary
            form={form}
            employee={employee}
            periodLabel={periodLabel}
          />

          {/* Tabla Comparativa: Devengados vs Deducciones Lado a Lado */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* COLUMNA DEVENGADOS */}
            <EarningsColumn
              form={form}
              employee={employee}
              settlement={settlement}
              legal={legal}
            />

            {/* COLUMNA DEDUCCIONES */}
            <DeductionsColumn form={form} settlement={settlement} />
          </div>

          {/* Tarjeta de Resumen Neto Final */}
          <NetPayCard
            periodLabel={periodLabel}
            settlementDateStr={settlementDateStr}
            netPay={settlement.netPay}
          />

          <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-indigo-950 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Explicación de tu desprendible con IA
              </div>
              <button type="button" onClick={() => void handleExplainPayslip()} disabled={isExplainingAI} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-60">
                {isExplainingAI ? "Generando..." : "Explicar mi desprendible"}
              </button>
            </div>
            {aiExplainError && <p role="alert" className="text-xs text-red-700">{aiExplainError}</p>}
            {aiExplanation && <p className="text-sm leading-relaxed">{aiExplanation}</p>}
          </section>
        </div>

        {/* Footer con Acciones */}
        <PaySlipFooter
          onClose={onClose}
          handleDownloadPDF={handleDownloadPDF}
        />
      </div>
    </div>
  );
}
