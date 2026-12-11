import { describe, expect, it } from 'vitest';
import { batteryLevel, formatMeasure, temperatureLevel } from './measures';
import { advance, motionOf, ORIGIN } from './preview';
import {
  GAIT_SPEED,
  approachStep,
  CRAWL_CYCLE_S,
  CRAWL_LEG_S,
  CRAWL_SHIFT_S,
  crawlLeg,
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

describe('crawl gait', () => {
  const slots = [0, 1, 2, 3];
  const grid = (f: (t: number) => void) => {
    for (let t = 0; t < CRAWL_CYCLE_S; t += 0.01) f(t);
  };
  it('lifts at most one foot at a time', () => {
    grid((t) => {
      expect(slots.filter((k) => crawlLeg(t, k).lift > 0).length).toBeLessThanOrEqual(1);
    });
  });
  it('passes the legs in order: right pair, body, left pair, body', () => {
    const firstLift = slots.map((k) => {
      let first = -1;
      grid((t) => {
        if (first < 0 && crawlLeg(t, k).lift > 0) first = t;
      });
      return first;
    });
    expect(firstLift[0]).toBeLessThan(firstLift[1]);
    expect(firstLift[1]).toBeLessThan(firstLift[2]);
    expect(firstLift[2]).toBeLessThan(firstLift[3]);
  });
  it('raises, swings in the air, then lowers: three separate phases', () => {
    for (const k of slots) {
      let swingWhileLow = false;
      let prev = crawlLeg(0, k);
      grid((t) => {
        const c = crawlLeg(t, k);
        if (c.lift < 0.99 && c.lift > 0.01 && Math.abs(c.yaw - prev.yaw) > 0.02)
          swingWhileLow = true;
        prev = c;
      });
      expect(swingWhileLow).toBe(false);
    }
  });
  it('closes the cycle: each foot ends where it started, and never jumps', () => {
    for (const k of slots) {
      expect(crawlLeg(0, k).yaw).toBeCloseTo(crawlLeg(CRAWL_CYCLE_S, k).yaw);
      let prev = crawlLeg(0, k);
      grid((t) => {
        const c = crawlLeg(t, k);
        expect(Math.abs(c.yaw - prev.yaw)).toBeLessThan(0.08);
        expect(Math.abs(c.lift - prev.lift)).toBeLessThan(0.15);
        prev = c;
      });
    }
  });
  it('moves the body between the pairs: every foot goes back together, feet down', () => {
    const before = slots.map((k) => crawlLeg(2 * CRAWL_LEG_S, k).yaw);
    const after = slots.map((k) => crawlLeg(2 * CRAWL_LEG_S + CRAWL_SHIFT_S, k).yaw);
    slots.forEach((k, i) => {
      expect(after[i]).toBeLessThan(before[i]);
      expect(crawlLeg(2 * CRAWL_LEG_S + CRAWL_SHIFT_S / 2, k).lift).toBe(0);
    });
  });
});
