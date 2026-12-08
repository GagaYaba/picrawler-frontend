import { useEffect } from 'react';

type Props = { active: boolean; onEngage: () => void; onRequestRelease: () => void };

const Octagon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
    <path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z" fill="currentColor" />
    <path d="M8 8l8 8M16 8l-8 8" stroke="#ffffff" strokeWidth="2.4" />
  </svg>
);

/**
 * Arrêt d'urgence, un seul contrôle, dans l'en-tête fixe : visible et atteignable partout.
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
        <Octagon />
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
