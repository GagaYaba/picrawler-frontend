/** Mesure absente (`null`, `undefined`, non finie) : « — ». Jamais de valeur de remplacement. */
export const ABSENT = '—';

export function formatMeasure(value: number | null | undefined, unit: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ABSENT;
  return `${value.toFixed(digits).replace('.', ',')} ${unit}`;
}
