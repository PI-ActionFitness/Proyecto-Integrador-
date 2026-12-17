import { Lock, ShieldCheck } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface AuthorizerFieldProps {
  wl: WorkLogFormState;
}

export function AuthorizerField({ wl }: AuthorizerFieldProps) {
  const { isEmployee, register, errors } = wl;
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
          Persona que Autoriza *
        </span>
        {isEmployee && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
            <Lock className="w-2.5 h-2.5 text-amber-600" /> Asignado por
            Gerencia
          </span>
        )}
      </label>
      <input
        type="text"
        readOnly={isEmployee}
        placeholder="Ej. Andrés Ramírez (Supervisor)"
        {...register("authorizedBy")}
        className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium shadow-sm transition-all ${
          isEmployee
            ? "bg-slate-100/90 text-slate-600 border border-slate-200 cursor-not-allowed select-none font-semibold"
            : "bg-white border border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        }`}
      />
      {errors.authorizedBy && (
        <span className="text-red-500 text-xs font-semibold mt-1 block">
          {errors.authorizedBy.message}
        </span>
      )}
      {isEmployee ? (
        <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
          Los turnos de colaboradores son autorizados por la Coordinación o
          Gerencia de sede.
        </p>
      ) : (
        <p className="text-[11px] text-slate-400 mt-1">
          Nombre y cargo del supervisor o gerente que autoriza el turno.
        </p>
      )}
    </div>
  );
}
