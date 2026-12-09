import { beforeEach, describe, expect, it } from 'vitest';
import { clampOffset, DEFAULT_LAYOUT, loadLayout, saveLayout } from './layout';

beforeEach(() => localStorage.clear());

describe('layout', () => {
  it('keeps a card inside the zone', () => {
    const natural = { left: 100, top: 100, right: 300, bottom: 200 };
    const zone = { left: 0, top: 0, right: 1000, bottom: 600 };
    expect(clampOffset({ x: 5000, y: 5000 }, natural, zone)).toEqual({ x: 700, y: 400 });
    expect(clampOffset({ x: -5000, y: -5000 }, natural, zone)).toEqual({ x: -100, y: -100 });
    expect(clampOffset({ x: 20, y: 30 }, natural, zone)).toEqual({ x: 20, y: 30 });
  });
  it('pulls a card that grew past the top edge back into view, top aligned if too tall', () => {
    const zone = { left: 0, top: 56, right: 1000, bottom: 700 };
    // Carte qui grandit vers le haut : son haut est passé sous le bandeau.
    expect(
      clampOffset({ x: 0, y: -200 }, { left: 0, top: 300, right: 270, bottom: 600 }, zone),
    ).toEqual({
      x: 0,
      y: -200,
    });
    expect(
      clampOffset({ x: 0, y: -300 }, { left: 0, top: 300, right: 270, bottom: 600 }, zone).y,
    ).toBe(-244);
    // Plus haute que la zone : alignée en haut.
    expect(
      clampOffset({ x: 0, y: 0 }, { left: 0, top: 100, right: 270, bottom: 900 }, zone).y,
    ).toBe(-44);
  });
  it('bounds nothing when the zone has no size', () => {
    const z = { left: 0, top: 0, right: 0, bottom: 0 };
    expect(clampOffset({ x: 9, y: 9 }, z, z)).toEqual({ x: 9, y: 9 });
  });
  it('saves and restores one layout per card, with safe defaults', () => {
    expect(loadLayout('tele')).toEqual(DEFAULT_LAYOUT);
    saveLayout('tele', { x: 10, y: -20, collapsed: true });
    saveLayout('cam', { x: 1, y: 2, collapsed: false });
    expect(loadLayout('tele')).toEqual({ x: 10, y: -20, collapsed: true });
    expect(loadLayout('cam')).toEqual({ x: 1, y: 2, collapsed: false });
  });
  it('ignores a damaged store', () => {
    localStorage.setItem('piwee.layout.v2', '{oops');
    expect(loadLayout('tele')).toEqual(DEFAULT_LAYOUT);
    localStorage.setItem('piwee.layout.v2', JSON.stringify({ tele: { x: 'a', collapsed: 'yes' } }));
    expect(loadLayout('tele')).toEqual(DEFAULT_LAYOUT);
  });
});
