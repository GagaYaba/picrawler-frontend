import { describe, expect, it } from 'vitest';
import { advance, ORIGIN, PREVIEW } from './preview';

describe('advance', () => {
  it('walks along the heading', () => {
    const p = advance(ORIGIN, 'forward', 2);
    expect(p.xCm).toBeCloseTo(2 * PREVIEW.stepCm);
    expect(p.yCm).toBeCloseTo(0);
    expect(advance(p, 'backward', 2).xCm).toBeCloseTo(0);
  });
  it('turns left (positive) or right (negative) without moving', () => {
    expect(advance(ORIGIN, 'left', 2)).toEqual({
      xCm: 0,
      yCm: 0,
      headingDeg: 2 * PREVIEW.turnDegPerStep,
    });
    expect(advance(ORIGIN, 'right', 1).headingDeg).toBe(-PREVIEW.turnDegPerStep);
  });
  it('walks toward the new heading after a quarter turn', () => {
    const turned = { ...ORIGIN, headingDeg: 90 };
    const p = advance(turned, 'forward', 1);
    expect(p.xCm).toBeCloseTo(0);
    expect(p.yCm).toBeCloseTo(PREVIEW.stepCm);
  });
  it('keeps the model inside the view', () => {
    expect(advance(ORIGIN, 'forward', 1000).xCm).toBe(PREVIEW.limitCm);
  });
});
