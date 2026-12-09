/**
 * Disposition des cartes flottantes : décalage par rapport à la place par défaut et état réduit.
 * Rien de secret : conservé dans le navigateur.
 */
export type Offset = { x: number; y: number };
export type CardLayout = Offset & { collapsed: boolean };

const KEY = 'piwee.layout.v2';
export const DEFAULT_LAYOUT: CardLayout = { x: 0, y: 0, collapsed: false };

type Stored = Record<string, Partial<CardLayout>>;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function loadLayout(id: string): CardLayout {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Stored;
    const c = all[id];
    return c ? { x: num(c.x), y: num(c.y), collapsed: c.collapsed === true } : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveLayout(id: string, layout: CardLayout): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Stored;
    localStorage.setItem(KEY, JSON.stringify({ ...all, [id]: layout }));
  } catch {
    /* stockage indisponible : la disposition reste en mémoire */
  }
}

export type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Garde la carte entièrement dans la zone. `natural` est le cadre de la carte sans décalage ;
 * une zone sans dimension (pas de mise en page) ne borne rien.
 */
export function clampOffset(o: Offset, natural: Box, bounds: Box): Offset {
  if (bounds.right - bounds.left <= 0 || bounds.bottom - bounds.top <= 0) return o;
  const within = (v: number, min: number, max: number) =>
    Math.min(Math.max(v, min), Math.max(min, max));
  return {
    x: within(o.x, bounds.left - natural.left, bounds.right - natural.right),
    y: within(o.y, bounds.top - natural.top, bounds.bottom - natural.bottom),
  };
}
