import { useEffect, useRef } from 'react';
import type { Move } from '../domain/preview';

const ARROWS: Record<string, Move> = {
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Lettres du pavé, actives seulement quand un bouton du pavé a le focus. */
const LETTERS: Record<string, Move> = { z: 'forward', s: 'backward', q: 'left', d: 'right' };

type Options = { enabled: boolean; onMove: (m: Move) => void };

/**
 * Pilotage aux flèches, partout dans la page, sauf dans un champ, un curseur ou la vue 3D (où les
 * flèches tournent la caméra). Z, Q, S et D font de même, mais seulement quand un bouton du pavé a
 * le focus : une lettre seule ne doit rien déclencher ailleurs (frappe, commande vocale). Échap
 * n'est jamais lu ici : il enclenche l'arrêt d'urgence.
 */
export function useMovementKeys({ enabled, onMove }: Options) {
  const live = useRef({ enabled, onMove });
  useEffect(() => {
    live.current = { enabled, onMove };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cur = live.current;
      if (!cur.enabled || e.defaultPrevented || e.repeat) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      const letter = e.key.length === 1 ? LETTERS[e.key.toLowerCase()] : undefined;
      if (letter && !t?.closest('.padgrid')) return;
      const move = ARROWS[e.key] ?? letter;
      if (!move) return;
      if (t?.closest('input, textarea, select, [contenteditable], canvas, [role="slider"]')) return;
      e.preventDefault();
      cur.onMove(move);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
