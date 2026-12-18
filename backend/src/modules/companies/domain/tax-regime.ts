export const TAX_REGIMES = [
  'RESPONSABLE_IVA',
  'NO_RESPONSABLE_IVA',
  'REGIMEN_SIMPLE',
  'REGIMEN_ESPECIAL',
] as const;

export type TaxRegime = (typeof TAX_REGIMES)[number];
