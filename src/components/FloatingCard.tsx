import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { clampOffset, loadLayout, saveLayout, type Box, type CardLayout } from '../domain/layout';

/**
 * Cadre de la carte sans son décalage : position de mise en page (indifférente à `transform`, donc
 * exacte même pendant une transition) dans le repère du parent positionné.
 */
function naturalBox(el: HTMLElement): Box {
  const parent = el.offsetParent?.getBoundingClientRect();
  const left = (parent?.left ?? 0) + el.offsetLeft;
  const top = (parent?.top ?? 0) + el.offsetTop;
  return { left, top, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
}

const STEP = 16;
const BIG_STEP = 64;

type Props = {
  /** Identifiant stable, clé de la disposition conservée. */
  id: string;
  title: string;
  className?: string;
  /** Attribut `id` de la carte, pour la cibler (portée d'un raccourci par exemple). */
  domId?: string;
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
export function FloatingCard({ id, title, className = '', domId, children }: Props) {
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
  const current = useRef(layout);
  useEffect(() => {
    current.current = layout;
  });

  // Une carte qui change de taille (réduite ou développée, fenêtre redimensionnée) reste entière
  // dans la vue : les cartes du bas grandissent vers le haut et ne doivent pas passer sous le bandeau.
  useEffect(() => {
    const el = ref.current;
    const zone = el?.closest('.studio');
    if (!el || !zone || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      // Carte masquée (colonne cachée) : aucune mise en page à mesurer, on ne touche à rien.
      if (drag.current || el.offsetWidth === 0 || el.offsetHeight === 0) return;
      const cur = current.current;
      const next = clampOffset(
        { x: cur.x, y: cur.y },
        naturalBox(el),
        zone.getBoundingClientRect(),
      );
      if (next.x === cur.x && next.y === cur.y) return;
      const value = { ...next, collapsed: cur.collapsed };
      setLayout(value);
      saveLayout(id, value);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(zone);
    return () => ro.disconnect();
  }, [id]);

  /** Garde la carte dans la zone, d'après son cadre sans décalage. */
  const clamp = useCallback((x: number, y: number) => {
    const el = ref.current;
    const zone = el?.closest('.studio');
    if (!el || !zone) return { x, y };
    return clampOffset({ x, y }, naturalBox(el), zone.getBoundingClientRect());
  }, []);

  const place = useCallback(
    (x: number, y: number, collapsed: boolean) => {
      const next = { ...clamp(x, y), collapsed };
      setLayout(next);
      saveLayout(id, next);
    },
    [id, clamp],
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
    const zone = el?.closest('.studio')?.getBoundingClientRect() ?? null;
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      ox: layout.x,
      oy: layout.y,
      x: layout.x,
      y: layout.y,
      natural: el ? naturalBox(el) : { left: 0, top: 0, right: 0, bottom: 0 },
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
      id={domId}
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
