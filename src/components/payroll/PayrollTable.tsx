import { PayrollDesktopTable } from "./PayrollDesktopTable";
import { PayrollMobileList } from "./PayrollMobileList";
import type {
  PayrollRow,
  PayrollTotals,
  QuincenaEmployee,
} from "./quincenal-calculations";

interface PayrollTableProps {
  quincenaLabel: string;
  loading: boolean;
  payrollRows: PayrollRow[];
  totals: PayrollTotals;
  onOpenPaySlip: (employee: QuincenaEmployee) => void;
}

// Planilla de toda la empresa: tarjetas en móvil y tabla con totales en escritorio.
export function PayrollTable({
  quincenaLabel,
  loading,
  payrollRows,
  totals,
  onOpenPaySlip,
}: PayrollTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900 uppercase tracking-wide">
            Planilla de Liquidación • Toda la Empresa ({quincenaLabel})
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Incluye sueldo básico de la quincena, turnos/recargos, auxilio
            proporcional (&lt; 2 SMMLV), deducciones legales del 4% y neto a
            pagar.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">
          Calculando nómina de todos los empleados...
        </div>
      ) : payrollRows.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400">
          No hay empleados en la base de datos.
        </div>
      ) : (
        <>
          {/* Vista Móvil (Cards de Nómina Quincenal) */}
          <PayrollMobileList
            payrollRows={payrollRows}
            onOpenPaySlip={onOpenPaySlip}
          />

          {/* Vista de Escritorio (Tabla Completa) */}
          <PayrollDesktopTable
            payrollRows={payrollRows}
            totals={totals}
            onOpenPaySlip={onOpenPaySlip}
          />
        </>
      )}
    </div>
  );
}
