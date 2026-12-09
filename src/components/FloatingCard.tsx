import { useCallback, useId, useRef, useState } from 'react';
import {
  clampOffset,
  loadLayout,
  saveLayout,
  type Box,
  type CardLayout,
  type Offset,
} from '../domain/layout';

const STEP = 16;
const BIG_STEP = 64;

type Props = {
  /** Identifiant stable, clé de la disposition conservée. */
  id: string;
  title: string;
  className?: string;
  children: React.ReactNode;
};

const Grip = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
    <path
      d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);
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
 * Fenêtre flottante réductible et déplaçable. Déplacement à la souris ou au doigt (poignée) et au
 * clavier (poignée ciblée : flèches, Maj pour de grands pas, Début pour replacer). Aucune touche
 * de caractère, et jamais Échap, réservé à l'arrêt d'urgence. La carte reste dans la vue.
 */
export function FloatingCard({ id, title, className = '', children }: Props) {
  const uid = useId();
  const headId = `${uid}-h`;
  const bodyId = `${uid}-b`;
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{
    px: number;
    py: number;
    ox: number;
    oy: number;
    x: number;
    y: number;
    /** Cadres mesurés une fois au début du glissé : aucune lecture de mise en page ensuite. */
    natural: Box;
    zone: Box | null;
  } | null>(null);
  const frame = useRef(0);
  const [layout, setLayout] = useState<CardLayout>(() => loadLayout(id));
  const [dragging, setDragging] = useState(false);

  /** Garde la carte dans la zone, en comparant son cadre sans décalage à celui de la zone. */
  const clamp = useCallback((x: number, y: number, from: Offset) => {
    const el = ref.current;
    const zone = el?.closest('.studio');
    if (!el || !zone) return { x, y };
    const r = el.getBoundingClientRect();
    const natural = {
      left: r.left - from.x,
      top: r.top - from.y,
      right: r.right - from.x,
      bottom: r.bottom - from.y,
    };
    return clampOffset({ x, y }, natural, zone.getBoundingClientRect());
  }, []);

  const place = useCallback(
    (x: number, y: number, collapsed: boolean) => {
      const next = { ...clamp(x, y, layout), collapsed };
      setLayout(next);
      saveLayout(id, next);
    },
    [id, layout, clamp],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? BIG_STEP : STEP;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (e.key === 'Home') {
      e.preventDefault();
      place(0, 0, layout.collapsed);
    } else if (d[e.key]) {
      e.preventDefault();
      place(layout.x + d[e.key][0], layout.y + d[e.key][1], layout.collapsed);
    }
  };

  // Glissé : la carte suit le pointeur directement dans le DOM (une écriture par image, sans
  // nouveau rendu React) ; l'état et le stockage ne sont mis à jour qu'au relâchement.
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const el = ref.current;
    const r = el?.getBoundingClientRect();
    const zone = el?.closest('.studio')?.getBoundingClientRect() ?? null;
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      ox: layout.x,
      oy: layout.y,
      x: layout.x,
      y: layout.y,
      natural: r
        ? {
            left: r.left - layout.x,
            top: r.top - layout.y,
            right: r.right - layout.x,
            bottom: r.bottom - layout.y,
          }
        : { left: 0, top: 0, right: 0, bottom: 0 },
      zone,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
  };
  const paint = () => {
    frame.current = 0;
    const d = drag.current;
    if (d && ref.current) ref.current.style.transform = `translate(${d.x}px, ${d.y}px)`;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const raw = { x: d.ox + e.clientX - d.px, y: d.oy + e.clientY - d.py };
    const next = d.zone ? clampOffset(raw, d.natural, d.zone) : raw;
    d.x = next.x;
    d.y = next.y;
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  };
  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    setDragging(false);
    const next = { x: d.x, y: d.y, collapsed: layout.collapsed };
    setLayout(next);
    saveLayout(id, next);
  };

  return (
    <section
      ref={ref}
      className={`card ${className}${dragging ? ' dragging' : ''}`}
      aria-labelledby={headId}
      style={{ transform: `translate(${layout.x}px, ${layout.y}px)` }}
    >
      <div className="card-top">
        <h2 id={headId} className="card-h">
          {title}
        </h2>
        <div className="card-tools">
          <button
            type="button"
            className="iconbtn dragtool"
            aria-label={`Déplacer la fenêtre ${title}`}
            title="Déplacer : glisser, ou flèches du clavier (Maj : grands pas, Début : replacer)"
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <Grip />
          </button>
          <button
            type="button"
            className="iconbtn"
            aria-expanded={!layout.collapsed}
            aria-controls={bodyId}
            aria-label={`${layout.collapsed ? 'Développer' : 'Réduire'} la fenêtre ${title}`}
            title={layout.collapsed ? 'Développer' : 'Réduire'}
            onClick={() => place(layout.x, layout.y, !layout.collapsed)}
          >
            <Chevron up={!layout.collapsed} />
          </button>
        </div>
      </div>
      <div id={bodyId} hidden={layout.collapsed}>
        {children}
      </div>
    </section>
  );
}
