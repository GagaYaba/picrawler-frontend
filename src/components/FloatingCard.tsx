import { useCallback, useId, useRef, useState } from 'react';
import { clampOffset, loadLayout, saveLayout, type CardLayout } from '../domain/layout';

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
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const [layout, setLayout] = useState<CardLayout>(() => loadLayout(id));
  const [dragging, setDragging] = useState(false);

  const place = useCallback(
    (x: number, y: number, collapsed: boolean, persist: boolean) => {
      const el = ref.current;
      const zone = el?.closest('.studio');
      let next = { x, y };
      if (el && zone) {
        const r = el.getBoundingClientRect();
        // Cadre sans décalage : le cadre mesuré moins le décalage affiché.
        const cur = layout;
        const natural = {
          left: r.left - cur.x,
          top: r.top - cur.y,
          right: r.right - cur.x,
          bottom: r.bottom - cur.y,
        };
        next = clampOffset(next, natural, zone.getBoundingClientRect());
      }
      const value = { ...next, collapsed };
      setLayout(value);
      if (persist) saveLayout(id, value);
    },
    [id, layout],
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
      place(0, 0, layout.collapsed, true);
    } else if (d[e.key]) {
      e.preventDefault();
      place(layout.x + d[e.key][0], layout.y + d[e.key][1], layout.collapsed, true);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    drag.current = { px: e.clientX, py: e.clientY, ox: layout.x, oy: layout.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) place(d.ox + e.clientX - d.px, d.oy + e.clientY - d.py, layout.collapsed, false);
  };
  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    saveLayout(id, layout);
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
            onClick={() => place(layout.x, layout.y, !layout.collapsed, true)}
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
