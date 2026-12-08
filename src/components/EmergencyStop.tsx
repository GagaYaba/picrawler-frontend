import { useEffect } from 'react';
import { StopDot } from './icons';

type Props = { active: boolean; onEngage: () => void; onRequestRelease: () => void };

/**
 * Arrêt d'urgence, un seul contrôle, dans le bandeau fixe : visible et atteignable partout.
 * Échap l'enclenche, jamais ne le relâche. Le relâcher est une action distincte
 * (« Relâcher… »), qui demande une confirmation explicite. Aucun raccourci à caractère seul.
 */
export function EmergencyStop({ active, onEngage, onRequestRelease }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !active) {
        e.preventDefault();
        onEngage();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, onEngage]);

  return (
    <div className="estop-wrap">
      <button
        id="estop"
        type="button"
        className={active ? 'estop on' : 'estop'}
        aria-keyshortcuts="Escape"
        aria-disabled={active}
        onClick={active ? undefined : onEngage}
      >
        <StopDot />
        {active ? 'Arrêt enclenché' : "Arrêt d'urgence (Échap)"}
      </button>
      {active && (
        <button type="button" className="btn estop-release" onClick={onRequestRelease}>
          Relâcher…
        </button>
      )}
    </div>
  );
}
