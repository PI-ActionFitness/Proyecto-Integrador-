import { CheckCircle2, Lock, Unlock } from "lucide-react";
import type { PeriodClosedInfo, PeriodStatus } from "./quincenal-calculations";

interface PeriodStatusBannerProps {
  periodStatus: PeriodStatus;
  closedInfo: PeriodClosedInfo | null;
  workLogCount: number;
}

// Estado de cierre de la quincena con su auditoría (quién cerró, reabrió o pagó).
export function PeriodStatusBanner({
  periodStatus,
  closedInfo,
  workLogCount,
}: PeriodStatusBannerProps) {
  return (
    <div
      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
        periodStatus === "PAGADA"
          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-950 shadow-xs"
          : periodStatus === "CERRADA"
            ? "bg-amber-500/10 border-amber-500/30 text-amber-950 shadow-xs"
            : "bg-slate-100 border-slate-200 text-slate-800"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
            periodStatus === "PAGADA"
              ? "bg-emerald-600 text-white shadow-sm"
              : periodStatus === "CERRADA"
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-blue-600 text-white shadow-sm"
          }`}
        >
          {periodStatus === "PAGADA" ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : periodStatus === "CERRADA" ? (
            <Lock className="w-5 h-5" />
          ) : (
            <Unlock className="w-5 h-5" />
          )}
        </div>
        <div>
          <div className="font-bold text-sm flex items-center gap-2">
            <span>
              {periodStatus === "PAGADA"
                ? "Quincena Pagada y Archivada"
                : periodStatus === "CERRADA"
                  ? "Quincena Cerrada (Pendiente de Pago)"
                  : "Quincena Abierta para Registro"}
            </span>
            {periodStatus === "PAGADA" ? (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-black bg-emerald-600 text-white shadow-xs">
                ✅ Pagada (Inmutable)
              </span>
            ) : periodStatus === "CERRADA" ? (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-black bg-amber-600 text-white shadow-xs">
                🔴 CERRADA (Pendiente de Pago)
              </span>
            ) : (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono font-black bg-blue-600 text-white shadow-xs">
                🟢 EN CURSO (Abierta para edición)
              </span>
            )}
          </div>
          <div className="text-[11px] mt-0.5 space-y-1">
            {periodStatus === "PAGADA" ? (
              <div className="flex flex-wrap items-center gap-2 text-emerald-900">
                <span>
                  🔒 Liquidación finalizada e inmutable. Dispersión bancaria
                  registrada (API bloqueada con HTTP 403).
                </span>
                {closedInfo?.paidByEmail && (
                  <span className="bg-white/80 border border-emerald-300 px-2 py-0.5 rounded font-bold text-emerald-800">
                    👤 Pagado por: {closedInfo.paidByEmail}
                    {closedInfo.paidAt && (
                      <>
                        {" "}
                        •{" "}
                        {new Date(closedInfo.paidAt).toLocaleString("es-CO", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </>
                    )}
                  </span>
                )}
              </div>
            ) : periodStatus === "CERRADA" ? (
              <div className="flex flex-wrap items-center gap-2 text-amber-900">
                <span>
                  🔒 Registros congelados para revisión contable. Pulsa
                  &quot;Marcar como Pagada&quot; para archivar definitivamente.
                </span>
                {closedInfo?.closedByEmail && (
                  <span className="bg-white/80 border border-amber-300 px-2 py-0.5 rounded font-bold text-amber-800">
                    👤 Auditor: {closedInfo.closedByEmail}
                    {closedInfo.closedAt && (
                      <>
                        {" "}
                        •{" "}
                        {new Date(closedInfo.closedAt).toLocaleString("es-CO", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </>
                    )}
                  </span>
                )}
              </div>
            ) : (
              <div className="text-slate-600 flex flex-wrap items-center gap-2">
                <span>
                  La Gerente puede revisar la liquidación en vivo. Una vez
                  validada, pulsa &quot;Cerrar Quincena&quot; para congelar el
                  período.
                </span>
                {closedInfo?.reopenedByEmail && (
                  <span className="bg-white/80 border border-slate-300 px-2 py-0.5 rounded font-bold text-slate-700">
                    🔄 Reabierta por: {closedInfo.reopenedByEmail}
                    {closedInfo.reopenedAt && (
                      <>
                        {" "}
                        •{" "}
                        {new Date(closedInfo.reopenedAt).toLocaleString(
                          "es-CO",
                          { dateStyle: "short", timeStyle: "short" },
                        )}
                      </>
                    )}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="text-right shrink-0">
        <span className="font-mono text-xs font-bold text-slate-700 bg-white/80 px-3 py-1 rounded-lg border border-slate-300">
          {workLogCount} turnos registrados en el período
        </span>
      </div>
    </div>
  );
}
