interface NetPayCardProps {
  periodLabel: string;
  settlementDateStr: string;
  netPay: number;
}

export function NetPayCard({
  periodLabel,
  settlementDateStr,
  netPay,
}: NetPayCardProps) {
  return (
    <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-lg border-2 border-orange-600">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-slate-400 font-bold">
            Resumen de Pago Neto
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">
            {periodLabel}
          </span>
        </div>
        <p className="text-[11px] sm:text-xs text-slate-300 mt-1">
          Fecha Liquidación:{" "}
          <strong className="text-white">{settlementDateStr}</strong>
        </p>
      </div>

      <div className="text-left sm:text-right">
        <span className="text-xs text-slate-400 uppercase font-semibold block">
          Total Neto a Transferir
        </span>
        <span className="text-xl sm:text-3xl font-black text-amber-400 tracking-tight">
          ${netPay.toLocaleString("es-CO")}{" "}
          <span className="text-xs text-slate-300">COP</span>
        </span>
      </div>
    </div>
  );
}
