import { LIMITS } from './limits';

/** Mesure absente (`null`, `undefined`, non finie) : « — ». Jamais de valeur de remplacement. */
export const ABSENT = '—';

export function formatMeasure(value: number | null | undefined, unit: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ABSENT;
  return `${value.toFixed(digits).replace('.', ',')} ${unit}`;
}

/** Niveau d'une mesure : un seul seuil provisoire par mesure, donc pas de niveau « attention ». */
export type Level = 'normal' | 'alert';
export const LEVEL_LABEL: Record<Level, string> = { normal: 'Normal', alert: 'Alerte' };

const present = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);

/** Batterie sous le seuil provisoire : alerte. Mesure absente : aucun niveau. */
export function batteryLevel(volts: number | null | undefined): Level | null {
  if (!present(volts)) return null;
  return volts < LIMITS.batteryMinV ? 'alert' : 'normal';
}

/** Température au-dessus du seuil provisoire : alerte. Mesure absente : aucun niveau. */
export function temperatureLevel(celsius: number | null | undefined): Level | null {
  if (!present(celsius)) return null;
  return celsius > LIMITS.tempMaxC ? 'alert' : 'normal';
}
