import { z } from "zod";

// Longitud mínima de contraseña (cambio y reinicio).
export const PASSWORD_MIN_LENGTH = 8;

export const EmployeeSchema = z.object({
  name: z.string().min(2, "El nombre completo debe tener al menos 2 caracteres"),
  documentNumber: z
    .string()
    .min(5, "La cédula debe tener al menos 5 dígitos")
    .regex(/^\d+$/, "La cédula debe contener únicamente números"),
  role: z.enum(["COACH", "COACH_PRO", "ASEADOR", "ASESOR"], {
    message: "Selecciona un rol válido",
  }),
  baseSalary: z
    .number()
    .positive("El salario base debe ser mayor a 0"),
  locationId: z.string().optional().nullable(),
});

export type EmployeeFormData = z.infer<typeof EmployeeSchema>;

export const WorkLogSchema = z.object({
  employeeId: z.string().min(1, "Debes seleccionar un colaborador"),
  locationId: z.string().optional(),
  date: z.string().min(1, "La fecha es obligatoria"),
  shiftType: z.enum(["AM", "PM", "PARTIDO", "INTERMEDIO", "DESCANSO"], {
    message: "Selecciona un tipo de turno válido",
  }),
  startTime1: z.string().min(1, "Hora de inicio obligatoria"),
  endTime1: z.string().min(1, "Hora de fin obligatoria"),
  startTime2: z.string().optional().nullable(),
  endTime2: z.string().optional().nullable(),
  authorizedBy: z.string().min(2, "El campo de persona que autoriza es obligatorio"),
  authorizedNovedad: z.boolean().optional(),
  isExtraDay: z.boolean().optional(),
});

export type WorkLogFormData = z.infer<typeof WorkLogSchema>;

// Edición de un turno (PUT): todo opcional; lo que no llega se toma del turno guardado.
export const WorkLogUpdateSchema = WorkLogSchema.pick({
  shiftType: true,
  startTime1: true,
  endTime1: true,
  startTime2: true,
  endTime2: true,
  locationId: true,
  authorizedNovedad: true,
  isExtraDay: true,
})
  .partial()
  // null en locationId quita la sede del turno (así lo envía EditWorkLogModal).
  .extend({ locationId: z.string().nullable().optional() });

export const LocationCreateSchema = z.object({
  name: z
    .string({ message: "El nombre de la sede es obligatorio" })
    .trim()
    .min(2, "El nombre de la sede debe tener al menos 2 caracteres")
    .max(80, "El nombre de la sede no puede superar 80 caracteres"),
  costCenterCode: z
    .string({ message: "El centro de costos es obligatorio" })
    .trim()
    .min(1, "El código de centro de costos es obligatorio")
    .max(20, "El código de centro de costos no puede superar 20 caracteres")
    .regex(/^[A-Za-z0-9_-]+$/, "El código solo puede contener letras, números, guiones o guion bajo"),
});

export type LocationCreateFormData = z.infer<typeof LocationCreateSchema>;

export const LocationUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre de la sede debe tener al menos 2 caracteres")
    .max(80, "El nombre de la sede no puede superar 80 caracteres")
    .optional(),
  costCenterCode: z
    .string()
    .trim()
    .min(1, "El código de centro de costos es obligatorio")
    .max(20, "El código de centro de costos no puede superar 20 caracteres")
    .regex(/^[A-Za-z0-9_-]+$/, "El código solo puede contener letras, números, guiones o guion bajo")
    .optional(),
  isActive: z.boolean().optional(),
});

export type LocationUpdateFormData = z.infer<typeof LocationUpdateSchema>;
