import { useState } from 'react';
import { isName, isPort, sshCommands, type Connection } from '../domain/connection';
import { LIMITS } from '../domain/limits';
import { AlertIcon, CloseIcon } from './icons';

export type TestResult = { ok: boolean; text: string } | null;
export type LinkKind = 'none' | 'connecting' | 'ok' | 'lost';

/** Port de l'API d'après VITE_API_URL ; « — » si l'adresse n'est pas lisible. */
function apiPort(url: string): string {
  try {
    const u = new URL(url);
    return u.port || (u.protocol === 'https:' ? '443' : '80');
  } catch {
    return '—';
  }
}

type Props = {
  link: LinkKind;
  apiUrl: string;
  connection: Connection;
  onConnection: (c: Connection) => void;
  /** Absent sans session : le test appelle GET /v1/telemetry avec le jeton. */
  onTest: (() => Promise<void>) | null;
  test: TestResult;
  onClose: () => void;
  /** Saisie du jeton (état de session), en tête du tiroir. */
  session: React.ReactNode;
};

function CopyLine({
  label,
  command,
  hint,
}: {
  label: string;
  command: string | null;
  hint: string;
}) {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  return (
    <div className="cmd">
      <span className="lbl">{label}</span>
      <div className="cmd-box">
        <code>{command ?? hint}</code>
        <button
          type="button"
          className="btn small"
          disabled={!command}
          aria-label={`Copier : ${label}`}
          onClick={() => {
            if (!navigator.clipboard) return setCopied('fail');
            navigator.clipboard.writeText(command ?? '').then(
              () => setCopied('ok'),
              () => setCopied('fail'),
            );
          }}
        >
          Copier
        </button>
      </div>
      <span className="sr" role="status">
        {copied === 'ok' ? 'Copié' : copied === 'fail' ? 'Copie impossible' : ''}
      </span>
      {copied === 'ok' && <small aria-hidden="true">✓ Copié</small>}
      {copied === 'fail' && <small>▲ Copie impossible : sélectionner la commande à la main.</small>}
    </div>
  );
}

const LINK_TEXT: Record<LinkKind, string> = {
  none: 'Aucune session : le robot n’est pas interrogé.',
  connecting: 'Connexion au robot en cours.',
  ok: 'Liaison active.',
  lost: 'Le robot s’est immobilisé en position ASSISE par sécurité.',
};

/** Touches de pilotage : voir `useMovementKeys`. */
const KEYS: [string, string][] = [
  ['Flèches', 'avancer, reculer, tourner à gauche ou à droite (partout dans la page)'],
  ['Z · S · Q · D', 'avancer, reculer, gauche, droite (focus dans les commandes de déplacement)'],
  ['Échap', "arrêt d'urgence ; il ne se relâche jamais par une touche"],
];

/** Problèmes courants et geste à faire ; les messages viennent de `ERROR_MESSAGES`. */
const TROUBLE: [string, string][] = [
  ['Jeton refusé (401)', 'Ressaisir le jeton dans « Session ». Il n’est jamais enregistré.'],
  ["Arrêt d'urgence (409)", "Relâcher l'arrêt d'urgence (bouton « Relâcher… »), puis recommander."],
  ['Vitesse refusée (422)', `Choisir une vitesse de ${LIMITS.speedMin} à ${LIMITS.speedMax}.`],
  [
    'Liaison perdue',
    'Le robot s’assoit seul quand la pulsation s’arrête. Vérifier le Wi-Fi et l’API, puis rouvrir la session.',
  ],
  [
    'Caméra indisponible',
    'Ouvrir le tunnel SSH ci-dessous dans un terminal, le laisser ouvert, puis « Réessayer ».',
  ],
];

/**
 * Aide : état de la liaison, connexion au robot (test, commandes SSH du README), touches et
 * dépannage. Aucun mot de passe n'est demandé ni enregistré.
 */
export function HelpDrawer(p: Props) {
  const [testing, setTesting] = useState(false);
  const c = p.connection;
  const cmd = sshCommands(c);
  const set = (k: keyof Connection) => (e: React.ChangeEvent<HTMLInputElement>) =>
    p.onConnection({ ...c, [k]: e.target.value.trim() });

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
        {p.link === 'lost' && (
          <small>
            Posture déduite de la règle de sécurité du robot : elle n&apos;est pas relevée tant que
            la liaison est coupée.
          </small>
        )}
      </p>

      <section aria-labelledby="keys-h">
        <h3 id="keys-h">Touches</h3>
        <dl className="keylist">
          {KEYS.map(([k, d]) => (
            <div key={k}>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="help-h">
        <h3 id="help-h">En cas de problème</h3>
        <dl className="keylist">
          {TROUBLE.map(([k, d]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="diag-h">
        <h3 id="diag-h">Connexion au robot</h3>
        <ul className="diag">
          <li>
            <label htmlFor="host">Hôte du robot</label>
            <input
              id="host"
              value={c.host}
              onChange={set('host')}
              autoComplete="off"
              spellCheck={false}
            />
            {c.host && !isName(c.host) && <small>▲ Caractères non admis.</small>}
            <label htmlFor="user">Utilisateur</label>
            <input
              id="user"
              value={c.user}
              onChange={set('user')}
              autoComplete="off"
              spellCheck={false}
            />
            {c.user && !isName(c.user) && <small>▲ Caractères non admis.</small>}
          </li>
          <li>
            <span className="name">Port API :</span> <b>{apiPort(p.apiUrl)}</b>
          </li>
        </ul>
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
        {!p.onTest && <p className="note">Ouvrir une session pour tester.</p>}
        <p role="status" className="testout">
          {testing ? 'Test en cours…' : p.test ? `${p.test.ok ? '✓' : '▲'} ${p.test.text}` : ''}
        </p>
      </section>

      <section aria-labelledby="ssh-h">
        <h3 id="ssh-h">Commandes SSH</h3>
        <div>
          <CopyLine
            label="Connexion SSH"
            command={cmd.connect}
            hint="Saisir l’hôte et l’utilisateur"
          />
          <div className="row ports">
            <label htmlFor="tp">Port local du tunnel</label>
            <input id="tp" value={c.tunnelPort} onChange={set('tunnelPort')} inputMode="numeric" />
            <label htmlFor="cp">Port du flux sur la Pi</label>
            <input id="cp" value={c.cameraPort} onChange={set('cameraPort')} inputMode="numeric" />
          </div>
          {(!isPort(c.tunnelPort) || !isPort(c.cameraPort)) && (
            <small>▲ Port invalide (1 à 65535).</small>
          )}
          <CopyLine
            label="Tunnel de la caméra"
            command={cmd.tunnel}
            hint="Saisir l’hôte, l’utilisateur et les ports"
          />
          <p className="note">Mêmes commandes sous PowerShell, CMD et Bash (client OpenSSH).</p>
        </div>
        <p className="note">Aucun mot de passe n&apos;est enregistré.</p>
      </section>
    </aside>
  );
}
