import { FileText, X } from "lucide-react";
import type { PaySlipEmployee } from "./payslip-calculations";

interface PaySlipHeaderProps {
  employee: PaySlipEmployee;
  onClose: () => void;
  titleId?: string;
}

export function PaySlipHeader({
  employee,
  onClose,
  titleId,
}: PaySlipHeaderProps) {
  return (
    <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between border-b border-orange-600 shrink-0">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shrink-0">
          <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <h2
              id={titleId}
              className="text-sm sm:text-base font-bold text-white tracking-wide truncate"
            >
              Desprendible de Nómina
            </h2>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-400 text-slate-950 shrink-0">
              LEGAL 2026
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-300 truncate">
            {employee.name} (C.C. {employee.documentNumber})
          </p>
        </div>
      </div>

      <button
        aria-label="Cerrar"
        onClick={onClose}
        className="text-slate-400 hover:text-white p-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
      >
        <X aria-hidden="true" className="w-5 h-5" />
      </button>
    </div>
  );
}
