import { describe, expect, it } from 'vitest';
import { batteryLevel, formatMeasure, temperatureLevel } from './measures';
import { advance, motionOf, ORIGIN } from './preview';

describe('formatMeasure', () => {
  it('shows « — » for an absent measure', () => {
    expect(formatMeasure(null, 'V')).toBe('—');
    expect(formatMeasure(undefined, '°C')).toBe('—');
    expect(formatMeasure(Number.NaN, 'V')).toBe('—');
  });
  it('shows the value with its unit and a decimal comma', () => {
    expect(formatMeasure(7.64, 'V')).toBe('7,6 V');
  });
});

describe('levels', () => {
  it('give no level without a measure', () => {
    expect(batteryLevel(null)).toBeNull();
    expect(temperatureLevel(Number.NaN)).toBeNull();
  });
  it('use the provisional thresholds', () => {
    expect(batteryLevel(7.2)).toBe('normal');
    expect(batteryLevel(7.19)).toBe('alert');
    expect(temperatureLevel(65)).toBe('normal');
    expect(temperatureLevel(65.1)).toBe('alert');
  });
});

describe('advance', () => {
  it('walks forward then back to the start', () => {
    const p = advance(ORIGIN, 'forward', 2);
    expect(p.xCm).toBeGreaterThan(0);
    expect(advance(p, 'backward', 2).xCm).toBeCloseTo(0);
  });
  it('turns left (positive) or right (negative) without moving', () => {
    const left = advance(ORIGIN, 'left', 1);
    expect([left.xCm, left.yCm]).toEqual([0, 0]);
    expect(left.headingDeg).toBeGreaterThan(0);
    expect(advance(ORIGIN, 'right', 1).headingDeg).toBeLessThan(0);
  });
  it('walks toward the new heading', () => {
    const p = advance({ ...ORIGIN, headingDeg: 90 }, 'forward', 1);
    expect(p.xCm).toBeCloseTo(0);
    expect(p.yCm).toBeGreaterThan(0);
  });
  it('keeps the model inside the view', () => {
    const far = advance(ORIGIN, 'forward', 1000).xCm;
    expect(advance(ORIGIN, 'forward', 2000).xCm).toBe(far);
  });
});

describe('motionOf', () => {
  it('maps orders to scene motions', () => {
    expect(motionOf({ kind: 'move', move: 'backward' })).toEqual({ kind: 'walk', sign: -1 });
    expect(motionOf({ kind: 'move', move: 'left' })).toEqual({ kind: 'turn', sign: 1 });
    expect(motionOf({ kind: 'pose', pose: 'sit' })).toEqual({ kind: 'sit', sign: 1 });
  });
});
