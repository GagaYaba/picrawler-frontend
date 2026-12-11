import { SPEED } from '../api/robotApi';
import type { Pose } from '../hooks/useDrive';
import type { Move } from '../domain/preview';
import { Card } from './Card';

type Props = {
  disabled: boolean;
  /** Raison de la fermeture des commandes, annoncée aux lecteurs d'écran. */
  gate?: string;
  speed: number;
  /** Ordre de déplacement en cours d'envoi, mis en évidence sur le pavé. */
  active: Move | null;
  onSpeed: (v: number) => void;
  onMove: (m: Move) => void;
  onPose: (p: Pose) => void;
  /** Le seul arrêt du contrat est l'arrêt d'urgence. */
  onStop: () => void;
};

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
    <path d={d} fill="currentColor" />
  </svg>
);
const UP = 'M12 6l7 11H5z';
const DOWN = 'M12 18L5 7h14z';
const LEFT = 'M6 12l11-7v14z';
const RIGHT = 'M18 12L7 5v14z';

/**
 * Commandes de déplacement : pavé circulaire (anneau de 4 secteurs et bouton Stop central),
 * vitesse de 20 à 70, poses. Ce sont des boutons : clic, Entrée ou Espace. Les flèches du clavier sont
 * gérées par `useMovementKeys`.
 */
export function MovementPanel(p: Props) {
  /**
   * Après un clic à la souris, le focus revient au pavé : le bouton ne reste pas noir (le noir
   * marque le focus clavier). Z, Q, S et D continuent de répondre. Au clavier, le focus reste.
   */
  const releaseToPad = (e: React.MouseEvent<HTMLElement>) => {
    if (e.detail > 0) e.currentTarget.closest<HTMLElement>('.padgrid')?.focus();
  };
  const sector = (m: Move, label: string, d: string) => (
    <button
      type="button"
      className={`sector s-${m}${p.active === m ? ' on' : ''}`}
      aria-label={label}
      disabled={p.disabled}
      onClick={(e) => {
        p.onMove(m);
        releaseToPad(e);
      }}
    >
      <Arrow d={d} />
    </button>
  );
  return (
    <Card title="Commandes de déplacement" className="p-move">
      {p.disabled && p.gate && (
        <p className="gate" role="status">
          {p.gate}
        </p>
      )}
      <div
        className="padgrid"
        tabIndex={-1}
        // Un clic donne le focus au pavé, même là où le navigateur ne le donne pas aux boutons :
        // Z, Q, S et D répondent alors.
        onPointerDown={(e) => e.currentTarget.focus()}
      >
        <span className="pl pl-up" aria-hidden="true">
          Avancer
        </span>
        <span className="pl pl-left" aria-hidden="true">
          Gauche
        </span>
        <div className="ring" role="group" aria-label="Marche et rotation">
          {sector('forward', 'Avancer', UP)}
          {sector('right', 'Droite', RIGHT)}
          {sector('backward', 'Reculer', DOWN)}
          {sector('left', 'Gauche', LEFT)}
          <span className="cross" aria-hidden="true" />
          <button
            type="button"
            className="stopkey"
            aria-label="Stop : enclenche l'arrêt d'urgence"
            onClick={(e) => {
              p.onStop();
              releaseToPad(e);
            }}
          >
            Stop
          </button>
        </div>
        <span className="pl pl-right" aria-hidden="true">
          Droite
        </span>
        <span className="pl pl-down" aria-hidden="true">
          Reculer
        </span>
      </div>
      <div className="speedrow">
        <label htmlFor="speed">Vitesse : {p.speed}</label>
        <span className="range">
          ({SPEED.min}-{SPEED.max})
        </span>
      </div>
      <input
        id="speed"
        type="range"
        aria-label={`Vitesse, plage ${SPEED.min} à ${SPEED.max}`}
        min={SPEED.min}
        max={SPEED.max}
        step={5}
        value={p.speed}
        disabled={p.disabled}
        onChange={(e) => p.onSpeed(Number(e.target.value))}
      />
      <p className="note keys">
        Clavier : une pression sur une flèche envoie un seul ordre (maintenir ne le répète pas).
        Échap : arrêt d&apos;urgence.
      </p>
      <div className="inline" role="group" aria-label="Posture">
        <span className="name">Posture :</span>
        <div className="seg">
          <button type="button" disabled={p.disabled} onClick={() => p.onPose('stand')}>
            Debout
          </button>
          <button type="button" disabled={p.disabled} onClick={() => p.onPose('sit')}>
            Assis
          </button>
        </div>
      </div>
    </Card>
  );
}
