import { describe, expect, it } from 'vitest';
import { batteryLevel, temperatureLevel } from './levels';

describe('levels', () => {
  it('give no level without a measure', () => {
    expect(batteryLevel(null)).toBeNull();
    expect(batteryLevel(undefined)).toBeNull();
    expect(temperatureLevel(Number.NaN)).toBeNull();
  });
  it('use the provisional thresholds (7,2 V and 65 °C)', () => {
    expect(batteryLevel(7.2)).toBe('normal');
    expect(batteryLevel(7.19)).toBe('alert');
    expect(temperatureLevel(65)).toBe('normal');
    expect(temperatureLevel(65.1)).toBe('alert');
  });
});
