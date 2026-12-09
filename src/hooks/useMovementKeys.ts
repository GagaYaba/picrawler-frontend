import { useEffect, useRef } from 'react';
import type { Move } from '../domain/preview';

const ARROWS: Record<string, Move> = {
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Clavier AZERTY : Z avancer, S reculer, Q tourner à gauche, D tourner à droite. */
const LETTERS: Record<string, Move> = { z: 'forward', s: 'backward', q: 'left', d: 'right' };

type Options = {
  enabled: boolean;
  onMove: (m: Move) => void;
  /** Les lettres Z Q S D agissent dans toute la page : choix de l'utilisatrice (RGAA 12.10). */
  lettersEverywhere: boolean;
  /** Conteneur dont le focus suffit à activer les lettres sans réglage. */
  scopeId: string;
};

/**
 * Pilotage au clavier. Les flèches commandent la marche partout, sauf dans un champ, un curseur ou
 * la vue 3D (où elles tournent la caméra). Les lettres sont des raccourcis à une seule touche :
 * elles n'agissent que si le focus est dans les commandes de déplacement, ou si l'utilisatrice a
 * activé l'option « toute la page ». Échap n'est jamais lu ici : il enclenche l'arrêt d'urgence.
 */
export function useMovementKeys({ enabled, onMove, lettersEverywhere, scopeId }: Options) {
  const live = useRef({ enabled, onMove, lettersEverywhere, scopeId });
  useEffect(() => {
    live.current = { enabled, onMove, lettersEverywhere, scopeId };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cur = live.current;
      if (!cur.enabled || e.defaultPrevented || e.repeat) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.closest('input, textarea, select, [contenteditable], canvas, [role="slider"]')) return;
      const arrow = ARROWS[e.key];
      const letter = e.shiftKey ? undefined : LETTERS[e.key.toLowerCase()];
      let move: Move | undefined = arrow;
      if (!move && letter) {
        const inScope = t?.closest(`#${cur.scopeId}`) != null;
        if (inScope || cur.lettersEverywhere) move = letter;
      }
      if (!move) return;
      e.preventDefault();
      cur.onMove(move);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
