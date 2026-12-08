import { describe, expect, it } from 'vitest';
import { formatMeasure } from './format';

describe('formatMeasure', () => {
  it('affiche « — » pour une mesure absente', () => {
    expect(formatMeasure(null, 'V')).toBe('—');
    expect(formatMeasure(undefined, '°C')).toBe('—');
    expect(formatMeasure(Number.NaN, 'V')).toBe('—');
  });
  it('affiche la valeur avec son unité, virgule décimale', () => {
    expect(formatMeasure(7.64, 'V')).toBe('7,6 V');
    expect(formatMeasure(0, 'V')).toBe('0,0 V');
  });
});
