"use client";

import { useEffect, useState } from "react";
import { Brain, RefreshCw } from "lucide-react";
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

  const [aiExplanation, setAiExplanation] = useState<{
    explanation: string;
    keyHighlights: string[];
    provider: string;
    source?: "cache" | "ai";
  } | null>(null);
  const [aiExplainError, setAiExplainError] = useState<string | null>(null);
  const [isExplainingAI, setIsExplainingAI] = useState(false);

  useEffect(() => {
    setAiExplanation(null);
    setAiExplainError(null);
  }, [isOpen, employee.id, selectedMonth, selectedYear, form.periodType]);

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

  const handleExplainPayslip = async () => {
    setIsExplainingAI(true);
    setAiExplainError(null);
    try {
      const apiPeriod =
        form.periodType === "QUINCENA_1"
          ? "Q1"
          : form.periodType === "QUINCENA_2"
            ? "Q2"
            : "ALL";
      const res = await fetch("/api/ai/explain-payslip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: employee.id,
          year: selectedYear,
          month: selectedMonth,
          period: apiPeriod,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg =
          json.error ||
          "No se pudo generar la explicación del desprendible.";
        setAiExplainError(msg);
        toast.error(msg);
        return;
      }
      setAiExplanation(json.data);
    } catch {
      const msg = "Error de conexión al consultar la explicación con IA.";
      setAiExplainError(msg);
      toast.error(msg);
    } finally {
      setIsExplainingAI(false);
    }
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

          {/* Error de Explicación IA con botón de Reintentar */}
          {aiExplainError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-red-700 font-medium">
                {aiExplainError}
              </div>
              <button
                type="button"
                onClick={handleExplainPayslip}
                disabled={isExplainingAI}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isExplainingAI ? "animate-spin" : ""}`}
                />
                <span>Reintentar</span>
              </button>
            </div>
          )}

          {/* Explicación del Desprendible con IA (HU-11) */}
          {aiExplanation && (
            <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Brain className="w-4 h-4 text-indigo-600 shrink-0" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
                    Explicación de tu Desprendible (IA)
                  </h4>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                  {aiExplanation.source === "cache"
                    ? "Caché"
                    : aiExplanation.provider === "mock"
                      ? "Modo Demo"
                      : aiExplanation.provider}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {aiExplanation.explanation}
              </p>
              {aiExplanation.keyHighlights.length > 0 && (
                <ul className="space-y-1 pt-1 border-t border-indigo-200/70">
                  {aiExplanation.keyHighlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-indigo-950 flex items-start gap-2"
                    >
                      <span className="text-indigo-500 font-bold mt-0.5">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer con Acciones */}
        <PaySlipFooter
          onClose={onClose}
          handleDownloadPDF={handleDownloadPDF}
          onExplainPayslip={handleExplainPayslip}
          isExplainingAI={isExplainingAI}
        />
      </div>
    </div>
  );
}
