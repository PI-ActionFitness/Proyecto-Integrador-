// Gimnasio activo. Fijo hasta la Etapa 5 (Organization + Membership); no viene de la base.
export interface TenantInfo {
  name: string;
  shortName: string;
  city: string;
}

export const PLATFORM_NAME = "Nomiflex";

export const CURRENT_TENANT: TenantInfo = {
  name: "Action Fitness",
  shortName: "AF",
  city: "Barranquilla",
};
