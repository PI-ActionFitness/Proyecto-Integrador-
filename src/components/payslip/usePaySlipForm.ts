"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateNightSurcharge } from "@/lib/calculations";
import {
  computeAutoSupplementaryPay,
  computeHolidayMetrics,
  computeShiftMetrics,
  computeTransport,
  filterLogsByPeriod,
  getDefaultBasic,
  getDefaultMobility,
  getDefaultTransportDays,
  type PaySlipEmployee,
  type PaySlipPeriod,
  type PaySlipWorkLog,
} from "./payslip-calculations";

// Campos editables del desprendible y su sincronización con el periodo y los turnos.
// El orden de los hooks y de los efectos es el del componente original: no reordenar.
export function usePaySlipForm(
  employee: PaySlipEmployee,
  workLogs: PaySlipWorkLog[],
  year?: number,
) {
  const [periodType, setPeriodType] = useState<PaySlipPeriod>("QUINCENA_1");

  // Básico del período editable
  const defaultBasic = getDefaultBasic(employee.baseSalary, periodType);
  const [basicSalaryInput, setBasicSalaryInput] = useState<string>(
    String(defaultBasic),
  );

  // Valor hora ordinaria legal (divisor 210 hrs para 2026)
  const hourlyRate = employee.baseSalary / 210;

  const filteredLogs = useMemo(
    () => filterLogsByPeriod(workLogs, periodType),
    [workLogs, periodType],
  );
  const holidayMetrics = useMemo(
    () => computeHolidayMetrics(filteredLogs, employee.baseSalary),
    [filteredLogs, employee.baseSalary],
  );
  const shiftMetrics = useMemo(
    () => computeShiftMetrics(filteredLogs, employee.baseSalary),
    [filteredLogs, employee.baseSalary],
  );

  // Turnos / Horas totales del período
  const supplementaryHours = filteredLogs.reduce(
    (acc, l) => acc + l.hoursWorked,
    0,
  );
  const autoSupplementaryPay = computeAutoSupplementaryPay(
    filteredLogs,
    employee.baseSalary,
    shiftMetrics,
  );

  // Estado editable para Horas Nocturnas y Valor Liquidado (35%)
  const [nightHoursInput, setNightHoursInput] = useState<string>(
    String(shiftMetrics.nightHours || 0),
  );
  const [supplementaryPayInput, setSupplementaryPayInput] = useState<string>(
    String(autoSupplementaryPay),
  );
  const [isManualSurchargeOverride, setIsManualSurchargeOverride] =
    useState<boolean>(false);

  // Concepto DOMINICAL/FESTI (1.90x)
  const [holidayPayInput, setHolidayPayInput] = useState<string>(
    String(holidayMetrics.holidayPay),
  );
  const [holidayHoursInput, setHolidayHoursInput] = useState<string>(
    String(holidayMetrics.holidayHours),
  );

  // Días de auxilio de transporte: 15 por quincena o 30 por mes; la gerencia los ajusta por faltas.
  const [transportDaysInput, setTransportDaysInput] = useState<string>(
    getDefaultTransportDays(periodType),
  );

  // Sincronizar días cuando cambia el período seleccionado
  useEffect(() => {
    setTransportDaysInput(getDefaultTransportDays(periodType));
  }, [periodType]);

  const { isEntitledToTransport, transportDays, transportAllowance } =
    computeTransport(employee.baseSalary, transportDaysInput, year);

  const [mobilityAllowanceInput, setMobilityAllowanceInput] = useState<string>(
    getDefaultMobility(periodType),
  );

  // Sincronizar movilidad cuando cambia el período
  useEffect(() => {
    setMobilityAllowanceInput(getDefaultMobility(periodType));
  }, [periodType]);

  // Inputs manuales gerenciales
  const [auxilioMonta, setAuxilioMonta] = useState<string>("0");
  const [completarTurnoHours, setCompletarTurnoHours] = useState<string>("15");
  const [completarTurnoValue, setCompletarTurnoValue] = useState<string>("0");
  const [disabilityPay, setDisabilityPay] = useState<string>("0");
  const [otherDeductions, setOtherDeductions] = useState<string>("0");

  // Sincronizar básico cuando cambia el período
  useEffect(() => {
    const calculatedBasic =
      periodType === "MES_COMPLETO"
        ? employee.baseSalary
        : Math.round(employee.baseSalary / 2);
    setBasicSalaryInput(String(calculatedBasic));
  }, [periodType, employee.baseSalary]);

  // Sincronizar pago de turnos cuando cambian los logs
  useEffect(() => {
    const hours = shiftMetrics.nightHours || 0;
    setNightHoursInput(String(hours));
    const autoPay =
      employee.baseSalary > 0
        ? calculateNightSurcharge(employee.baseSalary, hours)
        : autoSupplementaryPay;
    setSupplementaryPayInput(String(autoPay));
  }, [autoSupplementaryPay, shiftMetrics.nightHours, employee.baseSalary]);

  // Sincronizar dominicales/festivos cuando cambian los logs
  useEffect(() => {
    setHolidayPayInput(String(holidayMetrics.holidayPay));
    setHolidayHoursInput(String(holidayMetrics.holidayHours));
  }, [holidayMetrics.holidayPay, holidayMetrics.holidayHours]);

  return {
    periodType,
    setPeriodType,
    defaultBasic,
    basicSalaryInput,
    setBasicSalaryInput,
    hourlyRate,
    filteredLogs,
    holidayMetrics,
    shiftMetrics,
    supplementaryHours,
    autoSupplementaryPay,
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
