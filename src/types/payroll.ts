import { RoleValue, ShiftTypeValue } from "@/lib/constants";

// Fechas: string en el cliente (JSON) y Date al leerlas de Prisma en el servidor.
export type DateValue = string | Date;

export interface LocationItem {
  id: string;
  name: string;
  costCenterCode: string;
}

export interface Employee {
  id: string;
  name: string;
  documentNumber: string;
  role: RoleValue;
  baseSalary: number;
  locationId?: string | null;
  location?: LocationItem | null;
  createdAt: DateValue;
}

export interface WorkLog {
  id: string;
  employeeId: string;
  employee?: Employee;
  locationId?: string | null;
  location?: LocationItem | null;
  date: DateValue;
  shiftType: ShiftTypeValue;
  startTime1: string;
  endTime1: string;
  startTime2?: string | null;
  endTime2?: string | null;
  authorizedBy: string;
  updatedBy?: string | null;
  hoursWorked: number;
  isHoliday: boolean;
  isExtraDay?: boolean;
  isClosed?: boolean;
  totalPayment: number;
  createdAt: DateValue;
  // Desglose de horas detallado
  extraDayHours?: number | null;
  extraNightHours?: number | null;
  extraHolidayDayHours?: number | null;
  extraHolidayNightHours?: number | null;
  holidayDayHours?: number | null;
  regularHours?: number | null;
  nightSurchargeHours?: number | null;
  holidayNightHours?: number | null;
}
