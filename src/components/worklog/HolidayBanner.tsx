import { Calendar, Sparkles } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface HolidayBannerProps {
  wl: WorkLogFormState;
}

export function HolidayBanner({ wl }: HolidayBannerProps) {
  const { isHoliday, holidayStatus, holidayMultiplierLabel } = wl;
  return (
    <div
      className={`p-4 rounded-xl border transition-all text-xs flex items-center justify-between ${
        isHoliday
          ? "bg-amber-50/90 border-amber-300 text-amber-950 shadow-xs"
          : "bg-slate-50 border-slate-200 text-slate-700"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
            isHoliday
              ? "bg-amber-500 text-white shadow-xs"
              : "bg-slate-200 text-slate-600"
          }`}
        >
          {isHoliday ? (
            <Sparkles className="w-5 h-5 text-white" />
          ) : (
            <Calendar className="w-5 h-5 text-slate-600" />
          )}
        </div>
        <div>
          <div className="font-bold flex items-center gap-2">
            <span className="text-sm">
              {holidayStatus.holidayName || "Día Hábil Ordinario"}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold bg-white/90 border border-current/20">
              Auto-detectado
            </span>
          </div>
          <p className="text-[11px] opacity-80 mt-0.5">
            {holidayStatus.description}
          </p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span
          className={`text-xs font-mono font-extrabold px-3 py-1.5 rounded-full ${
            isHoliday
              ? "bg-amber-200 text-amber-900 border border-amber-300"
              : "bg-slate-200 text-slate-700"
          }`}
        >
          {isHoliday ? `${holidayMultiplierLabel} Festivo` : "1.00x Ordinario"}
        </span>
      </div>
    </div>
  );
}
