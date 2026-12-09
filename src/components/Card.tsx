import { useEffect, useId, useRef, useState } from 'react';

type Props = {
  title: string;
  className?: string;
  /** Carte réduite au départ. */
  startCollapsed?: boolean;
  children: React.ReactNode;
};

type Offset = { x: number; y: number };
type Box = { left: number; top: number; right: number; bottom: number };

const STEP = 10;
const BIG_STEP = 50;

/** Décalage ramené dans la zone visible : la carte, déplacée, y reste entière. */
export function clampOffset(offset: Offset, card: Box, zone: Box): Offset {
  const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return {
    x: within(
      offset.x,
      zone.left - card.left,
      Math.max(zone.left - card.left, zone.right - card.right),
    ),
    y: within(
      offset.y,
      zone.top - card.top,
      Math.max(zone.top - card.top, zone.bottom - card.bottom),
    ),
  };
}

/** Cadre de la carte sans son décalage, dans le repère de la page (indifférent à `transform`). */
function naturalBox(el: HTMLElement): Box {
  const parent = el.offsetParent?.getBoundingClientRect();
  const left = (parent?.left ?? 0) + el.offsetLeft;
  const top = (parent?.top ?? 0) + el.offsetTop;
  return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
}

const Chevron = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
    <path
      d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Carte du studio : on la déplace par son titre, à la souris ou au doigt, ou au clavier (titre
 * ciblé : flèches de 10 px, Maj + flèches de 50 px) ; une flèche la réduit ou la développe. Elle
 * reste dans la zone du studio, donc sous le bandeau. La position n'existe qu'en mémoire.
 */
export function Card({ title, className = '', startCollapsed = false, children }: Props) {
  const id = useId();
  const bodyId = `${id}-body`;
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(!startCollapsed);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ px: number; py: number; from: Offset; card: Box; zone: Box } | null>(null);
  const current = useRef(offset);
  useEffect(() => {
    current.current = offset;
  });

  const zoneBox = () => ref.current?.closest('.studio')?.getBoundingClientRect() ?? null;
  const place = (next: Offset) => {
    const el = ref.current;
    const zone = zoneBox();
    setOffset(el && zone ? clampOffset(next, naturalBox(el), zone) : next);
  };

  // Une carte qui change de taille, ou une fenêtre redimensionnée, ne la laisse pas sortir de la zone.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const zone = el.closest('.studio')?.getBoundingClientRect();
      if (!zone || drag.current || !el.offsetWidth || !el.offsetHeight) return;
      const next = clampOffset(current.current, naturalBox(el), zone);
      if (next.x !== current.current.x || next.y !== current.current.y) setOffset(next);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    const studio = el.closest('.studio');
    if (studio) observer.observe(studio);
    return () => observer.disconnect();
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = ref.current;
    const zone = zoneBox();
    if (!el || !zone || e.button > 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      from: current.current,
      card: naturalBox(el),
      zone,
    };
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    setOffset(
      clampOffset(
        { x: d.from.x + e.clientX - d.px, y: d.from.y + e.clientY - d.py },
        d.card,
        d.zone,
      ),
    );
  };
  const onPointerEnd = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const d = e.shiftKey ? BIG_STEP : STEP;
    const by: Record<string, Offset> = {
      ArrowLeft: { x: -d, y: 0 },
      ArrowRight: { x: d, y: 0 },
      ArrowUp: { x: 0, y: -d },
      ArrowDown: { x: 0, y: d },
    };
    const move = by[e.key];
    if (!move) return;
    // Les flèches déplacent la carte : elles ne pilotent pas le robot.
    e.preventDefault();
    place({ x: current.current.x + move.x, y: current.current.y + move.y });
  };

  return (
    <section
      ref={ref}
      className={`card${open ? '' : ' collapsed'}${dragging ? ' dragging' : ''} ${className}`}
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      aria-labelledby={id}
    >
      <h2 className="card-h">
        <button
          type="button"
          className="card-grip"
          aria-label={`${title} : déplacer la carte (flèches, Maj pour de plus grands pas)`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          <span id={id}>{title}</span>
        </button>
        <button
          type="button"
          className="card-toggle"
          aria-label={`${open ? 'Réduire' : 'Développer'} la carte ${title}`}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
        >
          <Chevron up={open} />
        </button>
      </h2>
      <div id={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
