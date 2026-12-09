import { ABSENT } from '../domain/measures';
import { Brand } from './Brand';
import { EmergencyStop } from './EmergencyStop';
import type { LinkKind } from './HelpDrawer';
import { AlertIcon, HeartIcon, HelpIcon } from './icons';

const LINK_PILL: Record<LinkKind | 'inactive', [string, string]> = {
  none: ['○', 'Non connecté'],
  connecting: ['◐', 'Connexion…'],
  ok: ['●', 'Connecté'],
  inactive: ['○', 'Liaison inactive'],
  lost: ['▲', 'Liaison perdue'],
};

type Props = {
  link: LinkKind;
  /** Le robot répond à la télémétrie mais n'est pas relié à sa carte. */
  inactive: boolean;
  /** Durée du dernier aller-retour de la pulsation ; null sans liaison. */
  latencyMs: number | null;
  helpOpen: boolean;
  onHelp: () => void;
  stopActive: boolean;
  onEngage: () => void;
  onRequestRelease: () => void;
};

/** Bandeau fixe : marque, état de la liaison, aide, arrêt d'urgence (atteignable partout). */
export function Header(p: Props) {
  const [icon, text] = LINK_PILL[p.link === 'ok' && p.inactive ? 'inactive' : p.link];
  return (
    <header className="top">
      <Brand />
      <span className="vsep" aria-hidden="true" />
      <dl className="status" aria-label="État de la liaison">
        <div>
          <dt>Liaison :</dt>
          <dd className={`pill ${p.link}`}>
            {p.link === 'lost' ? <AlertIcon size={14} /> : <span aria-hidden="true">{icon}</span>}{' '}
            {text}
          </dd>
        </div>
        <div>
          <dt>Pulsation :</dt>
          <dd>
            {p.latencyMs !== null ? (
              <>
                <HeartIcon /> OK ({p.latencyMs} ms)
              </>
            ) : (
              ABSENT
            )}
          </dd>
        </div>
      </dl>
      <div className="actions">
        <button
          type="button"
          className="btn"
          aria-pressed={p.helpOpen}
          aria-controls="drawer"
          onClick={p.onHelp}
        >
          <HelpIcon /> Aide
        </button>
        <EmergencyStop
          active={p.stopActive}
          onEngage={p.onEngage}
          onRequestRelease={p.onRequestRelease}
        />
      </div>
    </header>
  );
}
