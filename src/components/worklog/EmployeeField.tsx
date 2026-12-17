import { User } from "lucide-react";
import type { WorkLogFormState } from "./useWorkLogForm";

interface EmployeeFieldProps {
  wl: WorkLogFormState;
}

export function EmployeeField({ wl }: EmployeeFieldProps) {
  const {
    watchedEmployeeId,
    selectedEmployee,
    handleEmployeeChange,
    employees,
    errors,
  } = wl;
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
        <User className="w-3.5 h-3.5 text-slate-400" />
        Colaborador *
      </label>
      <select
        id="employee-select"
        value={watchedEmployeeId || (selectedEmployee?.id ?? "")}
        onChange={(e) => handleEmployeeChange(e.target.value)}
        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm cursor-pointer truncate"
      >
        {employees.map((emp) => (
          <option key={emp.id} value={emp.id}>
            {emp.name} ({emp.role})
          </option>
        ))}
      </select>
      {errors.employeeId && (
        <span className="text-red-500 text-xs font-semibold mt-1 block">
          {errors.employeeId.message}
        </span>
      )}
      {selectedEmployee && (
        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 px-0.5 font-medium">
          <span>
            Básico: ${selectedEmployee.baseSalary.toLocaleString("es-CO")} COP
          </span>
          <span className="font-mono text-slate-400">
            Hora: $
            {(selectedEmployee.baseSalary / 210).toLocaleString("es-CO", {
              maximumFractionDigits: 0,
            })}
          </span>
        </div>
      )}
    </div>
  );
}
