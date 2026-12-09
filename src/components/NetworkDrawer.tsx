import { useEffect, useRef, useState } from 'react';
import { isName, isPort, sshCommands, type Connection } from '../domain/connection';
import { AlertIcon, CloseIcon, DownloadIcon, RestartIcon } from './icons';

export type TestResult = { ok: boolean; text: string } | null;
export type DrawerSection = 'ssh' | 'maintenance';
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

const SHELLS = ['PowerShell', 'CMD', 'Bash'] as const;

type Props = {
  section: DrawerSection;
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

/** Action de maintenance en deux temps. L'étape finale n'a aucune route dans le contrat v1. */
function TwoStep({
  label,
  confirmLabel,
  icon,
}: {
  label: string;
  confirmLabel: string;
  icon: React.ReactNode;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  return (
    <div className="twostep">
      {step === 1 ? (
        <button type="button" className="btn wide" onClick={() => setStep(2)}>
          {icon}
          {label}
        </button>
      ) : (
        <div className="confirm-inline" role="group" aria-label={`Confirmer : ${label}`}>
          <p>Confirmer ? Cette action ne se défait pas.</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(1)}>
              Annuler
            </button>
            <button type="button" className="btn primary" disabled aria-describedby="na-note">
              {confirmLabel}
            </button>
          </div>
          <p id="na-note" className="note">
            Non disponible dans l&apos;API v1.
          </p>
        </div>
      )}
    </div>
  );
}

const LINK_TEXT: Record<LinkKind, string> = {
  none: 'Aucune session : le robot n’est pas interrogé.',
  connecting: 'Connexion au robot en cours.',
  ok: 'Liaison active.',
  lost: 'Le robot s’est immobilisé en position ASSISE par sécurité.',
};

/**
 * Assistant réseau et SSH : état de la liaison, diagnostic en trois lignes, commandes
 * documentées dans le README et maintenance. Aucun mot de passe n'est demandé ni enregistré.
 */
export function NetworkDrawer(p: Props) {
  const [wifi, setWifi] = useState(false);
  const [shell, setShell] = useState<(typeof SHELLS)[number]>('PowerShell');
  const [testing, setTesting] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const maintenance = useRef<HTMLElement>(null);
  const c = p.connection;
  const cmd = sshCommands(c);
  const set = (k: keyof Connection) => (e: React.ChangeEvent<HTMLInputElement>) =>
    p.onConnection({ ...c, [k]: e.target.value.trim() });

  useEffect(() => {
    // Fait défiler le seul tiroir : scrollIntoView déplacerait aussi la page (bandeau et arrêt
    // d'urgence hors de vue) alors que la page ne défile pas.
    const box = panel.current;
    const target = maintenance.current;
    if (p.section === 'maintenance' && box && target) {
      box.scrollTop += target.getBoundingClientRect().top - box.getBoundingClientRect().top;
    }
  }, [p.section]);

  return (
    <aside id="drawer" ref={panel} className="drawer" aria-labelledby="drawer-h">
      <div className="drawer-top">
        <h2 id="drawer-h" className="card-h">
          Assistant réseau &amp; SSH
        </h2>
        <button
          type="button"
          className="iconbtn"
          onClick={p.onClose}
          aria-label="Fermer l'assistant"
        >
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

      <section aria-labelledby="diag-h">
        <h3 id="diag-h">Diagnostic réseau</h3>
        <ol className="diag">
          <li>
            <label>
              <input type="checkbox" checked={wifi} onChange={(e) => setWifi(e.target.checked)} />{' '}
              Wi-Fi PC : sur le même réseau que le robot
            </label>
            <small>
              {wifi ? '✓ Confirmé par l’utilisatrice' : 'Non vérifiable par le navigateur'}
            </small>
          </li>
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
        </ol>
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
        <div role="tablist" aria-label="Terminal" className="tabs2">
          {SHELLS.map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              id={`tab-${s}`}
              aria-selected={shell === s}
              aria-controls="shell-panel"
              tabIndex={shell === s ? 0 : -1}
              className="tab"
              onClick={() => setShell(s)}
              onKeyDown={(e) => {
                const i = SHELLS.indexOf(shell);
                const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
                if (n === null) return;
                e.preventDefault();
                const next = SHELLS[(n + SHELLS.length) % SHELLS.length];
                setShell(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div id="shell-panel" role="tabpanel" aria-labelledby={`tab-${shell}`}>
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
          <p className="note">La commande est la même dans les trois terminaux.</p>
        </div>
        <p className="note">Aucun mot de passe n&apos;est enregistré.</p>
      </section>

      <section ref={maintenance} aria-labelledby="maint-h">
        <h3 id="maint-h">Maintenance sécurisée</h3>
        <p className="note">Confirmation en 2 temps. Validation explicite en deux étapes.</p>
        <TwoStep
          label="Redémarrer le robot"
          confirmLabel="Confirmer le redémarrage"
          icon={<RestartIcon />}
        />
        <TwoStep
          label="Mettre à jour le logiciel"
          confirmLabel="Confirmer la mise à jour"
          icon={<DownloadIcon />}
        />
      </section>
    </aside>
  );
}
