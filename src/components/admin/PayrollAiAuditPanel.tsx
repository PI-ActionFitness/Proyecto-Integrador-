"use client";

import React from "react";
import {
  AlertTriangle,
  AlertOctagon,
  Info,
  ShieldAlert,
  X,
  Bot,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import type {
  AIResponseSource,
  AuditSeverity,
  PayrollAuditAlert,
} from "@/infrastructure/ai/types";

interface PayrollAiAuditPanelProps {
  alerts: PayrollAuditAlert[] | null;
  employeeNameMap: Record<string, string>;
  periodLabel: string;
  source?: AIResponseSource;
  error?: string | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onClose: () => void;
}

const SEVERITY_STYLES: Record<
  AuditSeverity,
  {
    card: string;
    badge: string;
    label: string;
    icon: React.ReactNode;
  }
> = {
  CRITICAL: {
    card: "bg-red-50 border-red-300 text-red-950",
    badge: "bg-red-600 text-white",
    label: "CRÍTICA",
    icon: <AlertOctagon className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />,
  },
  HIGH: {
    card: "bg-orange-50 border-orange-300 text-orange-950",
    badge: "bg-orange-600 text-white",
    label: "ALTA",
    icon: <ShieldAlert className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />,
  },
  MEDIUM: {
    card: "bg-amber-50 border-amber-300 text-amber-950",
    badge: "bg-amber-500 text-slate-950",
    label: "MEDIA",
    icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
  },
  LOW: {
    card: "bg-sky-50 border-sky-200 text-sky-950",
    badge: "bg-sky-600 text-white",
    label: "BAJA",
    icon: <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />,
  },
};

export default function PayrollAiAuditPanel({
  alerts,
  employeeNameMap,
  periodLabel,
  source,
  error,
  isRetrying = false,
  onRetry,
  onClose,
}: PayrollAiAuditPanelProps) {
  const resolveEmployeeLabel = (employeeId: string): string => {
    if (employeeId === "GENERAL") return "Equipo General";
    return employeeNameMap[employeeId] || `Colaborador (${employeeId.slice(0, 8)})`;
  };

  return (
    <div className="bg-white border border-indigo-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-4 py-3 bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4 text-indigo-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black tracking-wide uppercase">
                Auditoría Pre-Cierre con IA
              </h3>
              {source && !error && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/15 text-indigo-100">
                  {source === "cache" ? "⚡ Caché" : "🤖 IA"}
                </span>
              )}
            </div>
            <p className="text-[11px] text-indigo-200">
              Período analizado: <strong className="text-white">{periodLabel}</strong>
              {alerts ? ` • ${alerts.length} hallazgo(s)` : ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Cerrar panel de auditoría IA"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error ? (
        <div className="p-4 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-red-900">
            <AlertOctagon className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p className="text-xs font-semibold leading-relaxed">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isRetrying ? "Reintentando..." : "Reintentar"}</span>
          </button>
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {(alerts || []).map((alert, index) => {
            const style = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.LOW;
            const displayName = resolveEmployeeLabel(alert.employeeId);
            return (
              <div
                key={`${alert.employeeId}-${alert.type}-${index}`}
                className={`p-3.5 rounded-xl border ${style.card} space-y-2 shadow-2xs`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {style.icon}
                    <div className="min-w-0">
                      <p className="text-xs font-black truncate">{displayName}</p>
                      <p className="text-[10px] font-mono opacity-75 uppercase tracking-wider">
                        {alert.type}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${style.badge}`}
                  >
                    {style.label}
                  </span>
                </div>

                <p className="text-xs leading-relaxed font-medium">{alert.description}</p>

                <div className="pt-1.5 border-t border-current/10 flex items-start gap-1.5 text-[11px] opacity-90">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    <strong>Sugerencia:</strong> {alert.suggestion}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
