import { LIMITS } from '../domain/limits';

export type Move = 'forward' | 'backward' | 'left' | 'right';
export type Pose = 'sit' | 'stand';

const ARROWS: Record<string, Move> = {
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

type Props = {
  disabled: boolean;
  /** Raison de la fermeture des commandes, annoncée aux lecteurs d'écran. */
  gate?: string;
  speed: number;
  steps: string;
  onSpeed: (v: number) => void;
  onSteps: (v: string) => void;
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
 * vitesse de 20 à 70, poses. Ce sont des boutons : clic, Entrée ou Espace ; les flèches du
 * clavier commandent la marche quand un secteur a le focus. Aucun raccourci à une seule lettre.
 */
export function MovementPanel(p: Props) {
  const sector = (m: Move, label: string, d: string) => (
    <button
      type="button"
      className={`sector s-${m}`}
      aria-label={label}
      disabled={p.disabled}
      onClick={() => p.onMove(m)}
      onKeyDown={(e) => {
        const k = ARROWS[e.key];
        if (k && !p.disabled) {
          e.preventDefault();
          p.onMove(k);
        }
      }}
    >
      <Arrow d={d} />
    </button>
  );
  return (
    <section className="card p-move" aria-labelledby="move-h">
      <h2 id="move-h" className="card-h">
        Commandes de déplacement
      </h2>
      {p.disabled && p.gate && (
        <p className="gate" role="status">
          {p.gate}
        </p>
      )}
      <div className="padgrid">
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
            onClick={p.onStop}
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
          ({LIMITS.speedMin}-{LIMITS.speedMax})
        </span>
      </div>
      <input
        id="speed"
        type="range"
        aria-label={`Vitesse, plage ${LIMITS.speedMin} à ${LIMITS.speedMax}`}
        min={LIMITS.speedMin}
        max={LIMITS.speedMax}
        step={5}
        value={p.speed}
        disabled={p.disabled}
        onChange={(e) => p.onSpeed(Number(e.target.value))}
      />
      <div className="inline">
        <label htmlFor="steps">Pas :</label>
        <input
          id="steps"
          type="number"
          min={1}
          step={1}
          value={p.steps}
          aria-label="Nombre de pas"
          onChange={(e) => p.onSteps(e.target.value)}
        />
      </div>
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
    </section>
  );
}
