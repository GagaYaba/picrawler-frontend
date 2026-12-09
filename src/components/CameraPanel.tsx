import { useEffect, useState } from 'react';
import { FloatingCard } from './FloatingCard';
import { CameraIcon } from './icons';

export const CAMERA_TIMEOUT_MS = 10_000;

type State = 'idle' | 'connecting' | 'active' | 'unavailable';

const TEXT: Record<State, [string, string]> = {
  idle: ['Flux non lancé', 'Tunnel SSH requis'],
  connecting: ['Connexion en cours', 'Attente de la première image'],
  active: ['Flux actif', ''],
  unavailable: ['Flux indisponible', 'Vérifier que le tunnel SSH est ouvert'],
};

const ICON: Record<State, string> = { idle: '○', connecting: '◐', active: '●', unavailable: '▲' };

type Props = {
  /** Adresse du tunnel (poste local), ou null si le port saisi est invalide. */
  url: string | null;
  /** Robot connecté : la carte s'agrandit, la vue de la caméra est alors l'élément principal. */
  large?: boolean;
};

/**
 * Flux de la caméra, reçu par le tunnel SSH. Rien n'est chargé tant que l'utilisatrice n'a pas cliqué sur
 * « Lancer le flux vidéo » : c'est la seule action qui crée l'image.
 */
export function CameraPanel({ url, large = false }: Props) {
  const [state, setState] = useState<State>('idle');

  useEffect(() => {
    if (state !== 'connecting') return;
    const id = setTimeout(() => setState('unavailable'), CAMERA_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [state]);

  const running = state === 'connecting' || state === 'active';
  const [title, hint] = TEXT[state];
  return (
    <FloatingCard id="cam" title="Flux caméra" className={`p-cam${large ? ' large' : ''}`}>
      <div className={`feed ${state}`}>
        {running && url && (
          <img
            src={url}
            alt="Flux de la caméra du robot"
            onLoad={() => setState('active')}
            onError={() => setState('unavailable')}
          />
        )}
        {state !== 'active' && (
          <p className="feed-msg" role="status">
            {state === 'idle' ? <CameraIcon /> : <span aria-hidden="true">{ICON[state]}</span>}
            <b>{title}</b>
            {hint && <small>{hint}</small>}
          </p>
        )}
      </div>
      <button
        type="button"
        className="btn wide"
        disabled={!url}
        onClick={() => setState(running ? 'idle' : 'connecting')}
      >
        {running
          ? 'Arrêter le flux'
          : state === 'unavailable'
            ? 'Réessayer'
            : 'Lancer le flux vidéo'}
      </button>
      {!url && <p className="note">Port du tunnel invalide : corriger dans « Aide ».</p>}
    </FloatingCard>
  );
}
