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
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
    <path d={d} fill="currentColor" />
  </svg>
);
const UP = 'M12 5l8 12H4z';
const DOWN = 'M12 19L4 7h16z';
const LEFT = 'M5 12l12-8v16z';
const RIGHT = 'M19 12L7 4v16z';

/**
 * Commandes de déplacement : croix directionnelle, vitesse de 20 à 70, poses. Ce sont des
 * boutons : clic, Entrée ou Espace ; les flèches du clavier commandent la marche quand une
 * touche de la croix a le focus. Aucun raccourci à une seule lettre (RGAA 12.10).
 */
export function MovementPanel(p: Props) {
  const arrow = (m: Move, label: string, d: string, area: string) => (
    <button
      type="button"
      className={`dpad-key ${area}`}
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
      <span className="dpad-label" aria-hidden="true">
        {label}
      </span>
    </button>
  );
  return (
    <section className="panel p-move" aria-labelledby="move-h">
      <h2 id="move-h" className="tele-h">
        Commandes de déplacement
      </h2>
      <div className="dpad" role="group" aria-label="Marche et rotation">
        {arrow('forward', 'Avancer', UP, 'a-up')}
        {arrow('left', 'Gauche', LEFT, 'a-left')}
        <button
          type="button"
          className="dpad-key a-stop"
          aria-label="Stop : enclenche l'arrêt d'urgence"
          onClick={p.onStop}
        >
          Stop
        </button>
        {arrow('right', 'Droite', RIGHT, 'a-right')}
        {arrow('backward', 'Reculer', DOWN, 'a-down')}
      </div>
      <div className="row">
        <label htmlFor="steps">Nombre de pas</label>
        <input
          id="steps"
          type="number"
          min={1}
          step={1}
          value={p.steps}
          onChange={(e) => p.onSteps(e.target.value)}
        />
      </div>
      <div className="row speed">
        <label htmlFor="speed">Vitesse : {p.speed}</label>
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
        <span className="range">
          ({LIMITS.speedMin}-{LIMITS.speedMax})
        </span>
      </div>
      <div className="row" role="group" aria-label="Posture">
        <span className="lbl">Posture :</span>
        <button
          type="button"
          className="btn"
          disabled={p.disabled}
          onClick={() => p.onPose('stand')}
        >
          Debout
        </button>
        <button type="button" className="btn" disabled={p.disabled} onClick={() => p.onPose('sit')}>
          Assis
        </button>
      </div>
      {p.disabled && p.gate && (
        <p className="note" role="status">
          {p.gate}
        </p>
      )}
    </section>
  );
}
