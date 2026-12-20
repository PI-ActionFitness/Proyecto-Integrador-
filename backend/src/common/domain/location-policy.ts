// Reglas de una sede, compartidas por el registro de empresa (companies) y por locations.
export const LOCATION_NAME_MIN_LENGTH = 2;
export const LOCATION_NAME_MAX_LENGTH = 80;
/** Centro de costos: 1 a 20 letras, números, guion o guion bajo. */
export const COST_CENTER_CODE_PATTERN = /^[A-Za-z0-9_-]{1,20}$/;
