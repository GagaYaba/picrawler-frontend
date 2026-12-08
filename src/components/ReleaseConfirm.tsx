import { useEffect, useRef } from 'react';

type Props = { onConfirm: () => void; onCancel: () => void; error: string | null };

/** Confirmation explicite avant de relâcher l'arrêt d'urgence. Le focus part sur « Annuler ». */
export function ReleaseConfirm({ onConfirm, onCancel, error }: Props) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="confirm" role="alertdialog" aria-labelledby="rc-t" aria-describedby="rc-d">
      <h2 id="rc-t" className="tele-h">
        Relâcher l&apos;arrêt d&apos;urgence ?
      </h2>
      <p id="rc-d">
        Le robot pourra de nouveau recevoir des commandes. Vérifier qu&apos;il est dégagé avant de
        confirmer.
      </p>
      {error && <p role="alert">⚠ {error}</p>}
      <div className="row">
        <button ref={cancel} type="button" className="btn" onClick={onCancel}>
          Annuler
        </button>
        <button type="button" className="btn primary" onClick={onConfirm}>
          Confirmer le relâchement
        </button>
      </div>
    </div>
  );
}
