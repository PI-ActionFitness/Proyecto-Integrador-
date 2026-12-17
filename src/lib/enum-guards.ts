import { Role, ShiftType } from "@/generated/prisma/client";

// Validan entrada externa contra los enums de Prisma, sin aserciones de tipo.
export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (Object.values(Role) as string[]).includes(value);
}

export function isShiftType(value: unknown): value is ShiftType {
  return typeof value === "string" && (Object.values(ShiftType) as string[]).includes(value);
}
