import { useMemo, useState } from 'react';
import { SPEED } from '../api/robotApi';
import { buildCtx } from '../domain/commands';
import { activeProfile, type Settings } from '../domain/connection';
import { CommandList } from './CommandList';
import { AlertIcon, CloseIcon } from './icons';
import { ProfileForm } from './ProfileForm';

export type TestResult = { ok: boolean; text: string } | null;
export type LinkKind = 'none' | 'connecting' | 'ok' | 'lost';

type Props = {
  link: LinkKind;
  settings: Settings;
  onSettings: (s: Settings) => void;
  /** Absent sans session : le test appelle GET /v1/telemetry avec le jeton. */
  onTest: (() => Promise<void>) | null;
  test: TestResult;
  onClose: () => void;
  /** Saisie du jeton (état de session), en tête du tiroir. */
  session: React.ReactNode;
};

const LINK_TEXT: Record<LinkKind, string> = {
  none: 'Aucune session : le robot n’est pas interrogé.',
  connecting: 'Connexion au robot en cours.',
  ok: 'Liaison active.',
  lost: 'Le robot s’est immobilisé en position ASSISE par sécurité.',
};

const KEYS: [string, string][] = [
  ['Flèches', 'avancer, reculer, tourner à gauche ou à droite'],
  ['Échap', "arrêt d'urgence ; il ne se relâche jamais par une touche"],
];

const TROUBLE: [string, string][] = [
  ['Jeton refusé (401)', 'Ressaisir le jeton dans « Session ». Il n’est jamais enregistré.'],
  ["Arrêt d'urgence (409)", "Relâcher l'arrêt d'urgence (« Relâcher… »), puis recommander."],
  ['Vitesse refusée (422)', `Choisir une vitesse de ${SPEED.min} à ${SPEED.max}.`],
  [
    'Liaison perdue',
    'Le robot s’assoit seul quand la pulsation s’arrête. Vérifier le Wi-Fi et l’API.',
  ],
  ['Caméra indisponible', 'Ouvrir le tunnel de la caméra dans un terminal et le laisser ouvert.'],
];

/** Aide : session, liaison, touches, dépannage, maintenance, profil et commandes à copier. */
export function HelpDrawer(p: Props) {
  const [testing, setTesting] = useState(false);
  const profile = activeProfile(p.settings);
  const ctx = useMemo(() => buildCtx(profile, p.settings.target), [profile, p.settings.target]);
  const list = (rows: [string, string][]) => (
    <dl className="keylist">
      {rows.map(([k, d]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{d}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <aside id="drawer" className="drawer" aria-labelledby="drawer-h">
      <div className="drawer-top">
        <h2 id="drawer-h" className="card-h">
          Aide
        </h2>
        <button type="button" className="iconbtn" onClick={p.onClose} aria-label="Fermer l'aide">
          <CloseIcon />
        </button>
      </div>
      <section aria-label="Session" className="sess">
        {p.session}
      </section>
      <p className={`linkbox ${p.link}`} role="status">
        {p.link === 'lost' ? (
          <AlertIcon />
        ) : (
          <span aria-hidden="true">{p.link === 'ok' ? '●' : '○'}</span>
        )}{' '}
        {p.link === 'lost' && <b>LIAISON PERDUE — </b>}
        {LINK_TEXT[p.link]}
      </p>
      <div className="row">
        <button
          type="button"
          className="btn"
          disabled={!p.onTest || testing}
          onClick={() => {
            setTesting(true);
            void p.onTest?.().finally(() => setTesting(false));
          }}
        >
          Tester la connexion
        </button>
        {!p.onTest && <small>Ouvrir une session pour tester.</small>}
      </div>
      <p role="status" className="testout">
        {testing ? 'Test en cours…' : p.test ? `${p.test.ok ? '✓' : '▲'} ${p.test.text}` : ''}
      </p>
      <details className="fold">
        <summary>Touches</summary>
        {list(KEYS)}
      </details>
      <details className="fold">
        <summary>En cas de problème</summary>
        {list(TROUBLE)}
      </details>
      <section aria-labelledby="maint-h">
        <h3 id="maint-h">Maintenance</h3>
        {['Redémarrer le robot', 'Mettre à jour le logiciel'].map((label) => (
          <div className="row" key={label}>
            <button type="button" className="btn wide" disabled aria-describedby="maint-n">
              {label}
            </button>
          </div>
        ))}
        <p id="maint-n" className="note">
          Non disponible : pas encore de route dans l&apos;API v1.
        </p>
      </section>
      <ProfileForm settings={p.settings} onSettings={p.onSettings} />
      <CommandList ctx={ctx} os={p.settings.os} />
    </aside>
  );
}
