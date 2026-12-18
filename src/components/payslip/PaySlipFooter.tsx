import { Brain, Download, Loader2 } from "lucide-react";

interface PaySlipFooterProps {
  onClose: () => void;
  handleDownloadPDF: () => void;
  onExplainPayslip?: () => void;
  isExplainingAI?: boolean;
}

export function PaySlipFooter({
  onClose,
  handleDownloadPDF,
  onExplainPayslip,
  isExplainingAI = false,
}: PaySlipFooterProps) {
  return (
    <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
      <button
        type="button"
        onClick={onClose}
        className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs border border-slate-300 transition-colors cursor-pointer text-center"
      >
        Cerrar
      </button>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
        {onExplainPayslip && (
          <button
            type="button"
            onClick={onExplainPayslip}
            disabled={isExplainingAI}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-line-strong bg-surface hover:bg-surface-2 disabled:opacity-60 text-ink font-bold rounded-xl text-xs transition-all cursor-pointer text-center"
          >
            {isExplainingAI ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Brain className="w-4 h-4 shrink-0 text-accent" aria-hidden="true" />
            )}
            <span>
              {isExplainingAI
                ? "Analizando…"
                : "Explicar mi desprendible"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDownloadPDF}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-slate-950 font-black rounded-xl text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer text-center"
        >
          <Download className="w-4 h-4 text-slate-950 shrink-0" />
          <span>Descargar Desprendible PDF</span>
        </button>
      </div>
    </div>
  );
}
