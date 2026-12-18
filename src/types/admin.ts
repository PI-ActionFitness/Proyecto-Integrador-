import type { ShiftTypeValue } from "@/lib/constants";

export interface LocationOption {
  id: string;
  name: string;
  costCenterCode: string;
}

export interface EmployeeMetric {
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    email?: string | null;
    user?: { email?: string | null; status?: string } | null;
    role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
    baseSalary: number;
    isActive?: boolean;
    locationId?: string | null;
    location?: LocationOption | null;
  };
  metrics: {
    totalHoursWorked: number;
    totalOvertimeHours: number;
    totalHolidayHours: number;
    totalNightHours?: number;
    totalPayment: number;
    supplementary?: number;
    shiftsCount: number;
  };
  workLogs: Array<{
    id: string;
    employeeId: string;
    date: string;
    shiftType: "AM" | "PM" | "PARTIDO" | "INTERMEDIO";
    startTime1: string;
    endTime1: string;
    startTime2?: string | null;
    endTime2?: string | null;
    authorizedBy: string;
    hoursWorked: number;
    isHoliday: boolean;
    isExtraDay?: boolean;
    isClosed?: boolean;
    totalPayment: number;
    supplementaryPayment?: number;
    createdAt: string;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  }>;
}

export interface PeriodStatusItem {
  id?: string;
  periodCode?: string;
  status?: "EN_CURSO" | "CERRADA" | "PAGADA";
  closedAt?: string | null;
  closedByEmail?: string | null;
  paidAt?: string | null;
  paidByEmail?: string | null;
}

export type EmployeeMetricWorkLog = EmployeeMetric["workLogs"][number];

// Perfil 360 (GET /api/admin/employees/[id]): el colaborador con su historial completo de turnos.
export type ProfileWorkLog = Omit<EmployeeMetricWorkLog, "shiftType"> & {
  shiftType: ShiftTypeValue;
  updatedBy?: string | null;
};

export type ProfileEmployee = EmployeeMetric["employee"] & {
  workLogs?: ProfileWorkLog[];
};
