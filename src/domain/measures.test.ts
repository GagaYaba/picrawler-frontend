import { describe, expect, it } from 'vitest';
import { batteryLevel, formatMeasure, temperatureLevel } from './measures';
import { advance, motionOf, ORIGIN } from './preview';
import {
  GAIT_SPEED,
  approachStep,
  GAIT_STEP_S,
  trotLeg,
  gaitOf,
  isSettled,
  toWorld,
} from '../scene/kinematics';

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
    const p = advance(ORIGIN, 'forward');
    expect(p.xCm).toBeGreaterThan(0);
    expect(advance(p, 'backward').xCm).toBeCloseTo(0);
  });
  it('turns left (positive) or right (negative) without moving', () => {
    const left = advance(ORIGIN, 'left');
    expect([left.xCm, left.yCm]).toEqual([0, 0]);
    expect(left.headingDeg).toBeGreaterThan(0);
    expect(advance(ORIGIN, 'right').headingDeg).toBeLessThan(0);
  });
  it('walks toward the new heading', () => {
    const p = advance({ ...ORIGIN, headingDeg: 90 }, 'forward');
    expect(p.xCm).toBeCloseTo(0);
    expect(p.yCm).toBeGreaterThan(0);
  });
  it('keeps the model inside the view', () => {
    let p = ORIGIN;
    for (let i = 0; i < 100; i++) p = advance(p, 'forward');
    const far = p.xCm;
    expect(advance(p, 'forward').xCm).toBe(far);
  });
});

describe('motionOf', () => {
  it('maps orders to scene motions', () => {
    expect(motionOf({ kind: 'move', move: 'backward' })).toEqual({ kind: 'walk', sign: -1 });
    expect(motionOf({ kind: 'move', move: 'left' })).toEqual({ kind: 'turn', sign: 1 });
    expect(motionOf({ kind: 'pose', pose: 'sit' })).toEqual({ kind: 'sit', sign: 1 });
  });
});

describe('walking cycle', () => {
  const FRAME = 1 / 60;
  const forward = motionOf({ kind: 'move', move: 'forward' });

  /** Rejoue ce que fait la scène à chaque image : l'ordre dure une image, la cible reste. */
  function run(orders: number, frames: number) {
    let target = ORIGIN;
    let x = 0;
    let z = 0;
    let last: typeof forward | null = null;
    const walking: boolean[] = [];
    for (let i = 0; i < frames; i++) {
      if (i < orders) target = advance(target, 'forward');
      const w = toWorld(target.xCm, target.yCm, target.headingDeg);
      const gap = Math.hypot(w.x - x, w.z - z);
      if (gap > 0) {
        const k = approachStep(gap, FRAME, GAIT_SPEED) / gap;
        x += (w.x - x) * k;
        z += (w.z - z) * k;
      }
      const settled = isSettled(Math.hypot(w.x - x, w.z - z), 0);
      // L'ordre n'est « en cours » que pendant la première image : la réponse de l'API est immédiate.
      const next: ReturnType<typeof gaitOf<typeof forward>> = gaitOf(
        i < orders ? forward : null,
        settled,
        last,
      );
      last = next.last;
      walking.push(next.gait !== null);
    }
    return walking;
  }

  it('keeps walking after the order ends, until the model reaches its target, then stops', () => {
    const walking = run(1, 600);
    expect(walking[0]).toBe(true);
    expect(walking[30]).toBe(true);
    const stop = walking.indexOf(false);
    expect(stop).toBeGreaterThan(20);
    expect(walking.slice(stop).every((w) => !w)).toBe(true);
  });

  it('does not stop between successive orders', () => {
    const walking = run(3, 1500);
    const stop = walking.indexOf(false);
    expect(stop).toBeGreaterThan(120);
    expect(walking.slice(0, stop).every(Boolean)).toBe(true);
    expect(walking.slice(stop).every((w) => !w)).toBe(true);
  });

  it('never overshoots the remaining gap', () => {
    expect(approachStep(0.001, 1, GAIT_SPEED)).toBeCloseTo(0.001);
    expect(approachStep(-2, FRAME, GAIT_SPEED)).toBeLessThan(0);
  });

  it('forgets the gait for a stand or sit order', () => {
    expect(gaitOf(motionOf({ kind: 'pose', pose: 'sit' }), false, forward).gait).toBeNull();
  });
});

describe('gait by diagonal pairs', () => {
  const pairA = [4, 2];
  const pairB = [1, 3];
  const sweep = (f: (t: number) => void) => {
    for (let t = 0; t < 4 * GAIT_STEP_S; t += 0.01) f(t);
  };
  it('moves the circled pair first, then the other pair, one leg at a time', () => {
    const lifted = (t: number, labels: number[]) => labels.filter((l) => trotLeg(t, l).lift > 0);
    sweep((t) => {
      const step = Math.floor(t / GAIT_STEP_S) % 2;
      const [mine, other] = step === 0 ? [pairA, pairB] : [pairB, pairA];
      expect(lifted(t, other)).toEqual([]);
      expect(lifted(t, mine).length).toBeLessThanOrEqual(1);
    });
    expect(trotLeg(0.25 * GAIT_STEP_S, 4).lift).toBeGreaterThan(0);
    expect(trotLeg(0.25 * GAIT_STEP_S, 2).lift).toBe(0);
    expect(trotLeg(0.75 * GAIT_STEP_S, 2).lift).toBeGreaterThan(0);
    expect(trotLeg(0.75 * GAIT_STEP_S, 4).lift).toBe(0);
    expect(trotLeg(1.25 * GAIT_STEP_S, 3).lift).toBeGreaterThan(0);
    expect(trotLeg(1.75 * GAIT_STEP_S, 1).lift).toBeGreaterThan(0);
  });
  it('raises, swings in the air, then lowers: three separate phases', () => {
    for (const label of [1, 2, 3, 4]) {
      let prev = trotLeg(0, label);
      sweep((t) => {
        const c = trotLeg(t, label);
        if (c.lift > 0.01 && c.lift < 0.99 && c.lift > 0) {
          const swingWhileLow = Math.abs(c.yaw - prev.yaw) > 0.02 && prev.lift > 0;
          expect(swingWhileLow).toBe(false);
        }
        prev = c;
      });
    }
  });
  it('pushes the other pair back on the ground while a pair swings: the body advances', () => {
    expect(trotLeg(0, 1).yaw).toBeCloseTo(0.5);
    expect(trotLeg(GAIT_STEP_S - 0.001, 1).yaw).toBeCloseTo(-0.5, 1);
    expect(trotLeg(0, 4).yaw).toBeCloseTo(-0.5);
    expect(trotLeg(GAIT_STEP_S - 0.001, 4).yaw).toBeCloseTo(0.5, 1);
  });
  it('never jumps, including between two steps', () => {
    for (const label of [1, 2, 3, 4]) {
      let prev = trotLeg(0, label);
      sweep((t) => {
        const c = trotLeg(t, label);
        expect(Math.abs(c.yaw - prev.yaw)).toBeLessThan(0.08);
        expect(Math.abs(c.lift - prev.lift)).toBeLessThan(0.15);
        prev = c;
      });
    }
  });
});
