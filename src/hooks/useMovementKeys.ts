import { useEffect, useRef } from 'react';
import type { Move } from '../domain/preview';

const ARROWS: Record<string, Move> = {
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

type Options = { enabled: boolean; onMove: (m: Move) => void };

/**
 * Pilotage aux flèches, partout dans la page, sauf dans un champ, un curseur ou la vue 3D (où les
 * flèches tournent la caméra). Aucune touche de caractère (une lettre seule se déclenche par
 * erreur en tapant et gêne la commande vocale) ; Échap n'est jamais lu ici : il enclenche l'arrêt
 * d'urgence.
 */
export function useMovementKeys({ enabled, onMove }: Options) {
  const live = useRef({ enabled, onMove });
  useEffect(() => {
    live.current = { enabled, onMove };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cur = live.current;
      const move = ARROWS[e.key];
      if (!move || !cur.enabled || e.defaultPrevented || e.repeat) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable], canvas, [role="slider"]')) return;
      e.preventDefault();
      cur.onMove(move);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
