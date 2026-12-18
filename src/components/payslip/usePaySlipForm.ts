"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateHourlyRate } from "@/lib/calculations";
import { computePeriodSupplements } from "@/lib/payroll";
import {
  computeTransport,
  filterLogsByPeriod,
  getDefaultBasic,
  getDefaultMobility,
  getDefaultTransportDays,
  type PaySlipEmployee,
  type PaySlipPeriod,
  type PaySlipWorkLog,
} from "./payslip-calculations";

// Campos editables del desprendible. Los valores por defecto salen de la liquidación única
// (src/lib/payroll), así que sin ajustes manuales coincide con la tabla quincenal.
export function usePaySlipForm(
  employee: PaySlipEmployee,
  workLogs: PaySlipWorkLog[],
  year?: number,
) {
  const [periodType, setPeriodType] = useState<PaySlipPeriod>("QUINCENA_1");

  const defaultBasic = getDefaultBasic(employee.baseSalary, periodType);
  const [basicSalaryInput, setBasicSalaryInput] = useState<string>(String(defaultBasic));

  const hourlyRate = calculateHourlyRate(employee.baseSalary);

  const filteredLogs = useMemo(() => filterLogsByPeriod(workLogs, periodType), [workLogs, periodType]);
  const supplements = useMemo(
    () => computePeriodSupplements(employee.baseSalary, filteredLogs),
    [employee.baseSalary, filteredLogs],
  );

  // Recargo nocturno: horas y valor (calculado desde las horas o ajustado a mano).
  const [nightHoursInput, setNightHoursInput] = useState<string>(String(supplements.nightHours));
  const [supplementaryPayInput, setSupplementaryPayInput] = useState<string>(String(supplements.nightSurcharge));
  const [isManualSurchargeOverride, setIsManualSurchargeOverride] = useState<boolean>(false);

  // Recargo dominical/festivo (solo el recargo; las horas de días extra van aparte).
  const [holidayPayInput, setHolidayPayInput] = useState<string>(String(supplements.holidaySurcharge));
  const [holidayHoursInput, setHolidayHoursInput] = useState<string>(String(supplements.holidayHours));

  const [overtimePayInput, setOvertimePayInput] = useState<string>(String(supplements.overtimePay));
  const [extraDayPayInput, setExtraDayPayInput] = useState<string>(String(supplements.extraDayPay));

  // Días de auxilio de transporte: 15 por quincena o 30 por mes; la gerencia los ajusta por faltas.
  const [transportDaysInput, setTransportDaysInput] = useState<string>(getDefaultTransportDays(periodType));
  const [mobilityAllowanceInput, setMobilityAllowanceInput] = useState<string>(getDefaultMobility(periodType));

  // Al cambiar el periodo se restablecen los valores que dependen de su duración.
  useEffect(() => {
    setBasicSalaryInput(String(getDefaultBasic(employee.baseSalary, periodType)));
    setTransportDaysInput(getDefaultTransportDays(periodType));
    setMobilityAllowanceInput(getDefaultMobility(periodType));
  }, [periodType, employee.baseSalary]);

  // Al cambiar los turnos del periodo se recalculan los suplementarios.
  useEffect(() => {
    setNightHoursInput(String(supplements.nightHours));
    setSupplementaryPayInput(String(supplements.nightSurcharge));
    setIsManualSurchargeOverride(false);
    setHolidayHoursInput(String(supplements.holidayHours));
    setHolidayPayInput(String(supplements.holidaySurcharge));
    setOvertimePayInput(String(supplements.overtimePay));
    setExtraDayPayInput(String(supplements.extraDayPay));
  }, [supplements]);

  const { isEntitledToTransport, transportDays, transportAllowance } = computeTransport(
    employee.baseSalary,
    transportDaysInput,
    year,
  );

  // Ajustes manuales de gerencia
  const [auxilioMonta, setAuxilioMonta] = useState<string>("0");
  const [completarTurnoHours, setCompletarTurnoHours] = useState<string>("15");
  const [completarTurnoValue, setCompletarTurnoValue] = useState<string>("0");
  const [disabilityPay, setDisabilityPay] = useState<string>("0");
  const [otherDeductions, setOtherDeductions] = useState<string>("0");

  return {
    periodType,
    setPeriodType,
    defaultBasic,
    basicSalaryInput,
    setBasicSalaryInput,
    hourlyRate,
    filteredLogs,
    supplements,
    nightHoursInput,
    setNightHoursInput,
    supplementaryPayInput,
    setSupplementaryPayInput,
    isManualSurchargeOverride,
    setIsManualSurchargeOverride,
    holidayPayInput,
    setHolidayPayInput,
    holidayHoursInput,
    setHolidayHoursInput,
    overtimePayInput,
    setOvertimePayInput,
    extraDayPayInput,
    setExtraDayPayInput,
    transportDaysInput,
    setTransportDaysInput,
    isEntitledToTransport,
    transportDays,
    transportAllowance,
    mobilityAllowanceInput,
    setMobilityAllowanceInput,
    auxilioMonta,
    setAuxilioMonta,
    completarTurnoHours,
    setCompletarTurnoHours,
    completarTurnoValue,
    setCompletarTurnoValue,
    disabilityPay,
    setDisabilityPay,
    otherDeductions,
    setOtherDeductions,
  };
}

export type PaySlipForm = ReturnType<typeof usePaySlipForm>;
