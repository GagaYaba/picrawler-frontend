import { useRef } from 'react';

type Props = { connected: boolean; onSubmit: (token: string) => void; onClear: () => void };

/**
 * Saisie du jeton de l'opératrice. Il ne vit qu'en mémoire (état de l'application) : ni stockage
 * du navigateur, ni URL. Le champ est vidé dès l'envoi.
 */
export function TokenForm({ connected, onSubmit, onClear }: Props) {
  const input = useRef<HTMLInputElement>(null);

  if (connected) {
    return (
      <div className="tokenform">
        <p className="note">
          Session ouverte. Le jeton reste en mémoire et disparaît à la fermeture.
        </p>
        <button type="button" className="btn" onClick={onClear}>
          Fermer la session
        </button>
      </div>
    );
  }
  return (
    <form
      className="tokenform"
      onSubmit={(e) => {
        e.preventDefault();
        const value = input.current?.value.trim() ?? '';
        if (!value) return;
        if (input.current) input.current.value = '';
        onSubmit(value);
      }}
    >
      <label htmlFor="token">Jeton de l&apos;opératrice</label>
      <input id="token" ref={input} type="password" autoComplete="off" required />
      <button type="submit" className="btn primary">
        Ouvrir la session
      </button>
    </form>
  );
}
