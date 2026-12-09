import { useId, useMemo, useRef, useState } from 'react';
import {
  buildCtx,
  CATALOG,
  customItem,
  search,
  TABS,
  type Ctx,
  type Item,
  type TabKey,
} from '../domain/commands';
import {
  blankConnection,
  isIp,
  isName,
  isPort,
  newId,
  type Connection,
  type Os,
  type Settings,
  type Target,
} from '../domain/connection';
import { LIMITS } from '../domain/limits';
import { AlertIcon, CloseIcon } from './icons';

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

const OS_LABEL: Record<Os, string> = { ps: 'PowerShell', cmd: 'CMD', sh: 'Bash / Zsh' };

/** Touches de pilotage : voir `useMovementKeys`. */
const KEYS: [string, string][] = [
  ['Flèches', 'avancer, reculer, tourner à gauche ou à droite (partout dans la page)'],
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
    'Ouvrir le tunnel de la caméra (onglet Connexion) dans un terminal, le laisser ouvert, puis « Réessayer ».',
  ],
];

const WHERE_LABEL = (item: Item, os: Os) =>
  item.where === 'robot'
    ? 'Robot (SSH)'
    : item.where === 'file'
      ? 'Fichier à créer'
      : `PC hôte · ${OS_LABEL[os]}`;

function CommandCard({ item, ctx, os }: { item: Item; ctx: Ctx; os: Os }) {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const text = item.gen(ctx, os);
  const left = text.match(/<[A-Za-zÀ-ÿ_]{2,22}>/g) ?? [];
  return (
    <article className="cmdcard">
      <div className="cmdcard-h">
        <h4>{item.title}</h4>
        <span className={`where ${item.where}`}>{WHERE_LABEL(item, os)}</span>
      </div>
      {item.desc && <p className="d">{item.desc}</p>}
      <div className="cmd-box">
        <pre>
          <code>{text}</code>
        </pre>
        <button
          type="button"
          className="btn small"
          aria-label={`Copier : ${item.title}`}
          onClick={() => {
            if (!navigator.clipboard) return setCopied('fail');
            navigator.clipboard.writeText(text).then(
              () => setCopied('ok'),
              () => setCopied('fail'),
            );
          }}
        >
          {copied === 'ok' ? 'Copié' : 'Copier'}
        </button>
      </div>
      <span className="sr" role="status">
        {copied === 'ok' ? 'Copié' : copied === 'fail' ? 'Copie impossible' : ''}
      </span>
      {copied === 'fail' && <small>▲ Copie impossible : sélectionner la commande à la main.</small>}
      {left.length > 0 && (
        <small className="todo">
          À compléter dans le profil ou dans le terminal : {[...new Set(left)].join(' ')}
        </small>
      )}
      {item.warn && (
        <small className="todo">
          <AlertIcon size={12} /> {item.warn}
        </small>
      )}
    </article>
  );
}

const FIELDS: { key: keyof Connection; label: string; check?: (v: string) => boolean }[] = [
  { key: 'user', label: 'Utilisateur', check: isName },
  { key: 'host', label: 'Hostname', check: isName },
  { key: 'ip', label: 'Adresse IP', check: isIp },
  { key: 'sshPort', label: 'Port SSH', check: isPort },
  { key: 'ssid', label: 'SSID Wi-Fi' },
  { key: 'cameraPort', label: 'Port du flux sur la Pi', check: isPort },
  { key: 'tunnelPort', label: 'Port local du tunnel', check: isPort },
  { key: 'apiPort', label: 'Port API', check: isPort },
  { key: 'service', label: 'Service systemd', check: isName },
];

/** Bouton en deux temps : le premier clic arme, le second confirme. */
function ConfirmButton({
  label,
  onConfirm,
  disabled,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={`btn small${armed ? ' primary' : ''}`}
      disabled={disabled}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? 'Confirmer ?' : label}
    </button>
  );
}

function ProfileForm({ settings, onSettings }: Pick<Props, 'settings' | 'onSettings'>) {
  const active = settings.profiles.find((p) => p.id === settings.active) ?? settings.profiles[0];
  const set = (patch: Partial<Connection>) =>
    onSettings({
      ...settings,
      profiles: settings.profiles.map((p) => (p.id === active.id ? { ...p, ...patch } : p)),
    });
  const select = (id: string) => onSettings({ ...settings, active: id });
  return (
    <section aria-labelledby="prof-h">
      <h3 id="prof-h">Profil (lieu ou robot)</h3>
      <div className="row">
        <label htmlFor="prof-sel" className="sr">
          Profil actif
        </label>
        <select id="prof-sel" value={active.id} onChange={(e) => select(e.target.value)}>
          {settings.profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || '(sans nom)'}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn small"
          onClick={() => {
            const p = blankConnection();
            onSettings({ ...settings, profiles: [...settings.profiles, p], active: p.id });
          }}
        >
          Nouveau
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => {
            const p = { ...active, id: newId(), name: `${active.name || 'Profil'} (copie)` };
            onSettings({ ...settings, profiles: [...settings.profiles, p], active: p.id });
          }}
        >
          Dupliquer
        </button>
        <ConfirmButton
          label="Supprimer"
          disabled={settings.profiles.length < 2}
          onConfirm={() => {
            const profiles = settings.profiles.filter((p) => p.id !== active.id);
            onSettings({ ...settings, profiles, active: profiles[0].id });
          }}
        />
      </div>
      <div className="fields">
        <div className="full">
          <label htmlFor="f-name">Nom du profil</label>
          <input
            id="f-name"
            value={active.name}
            onChange={(e) => set({ name: e.target.value })}
            autoComplete="off"
          />
        </div>
        {FIELDS.map((f) => {
          const v = active[f.key];
          const bad = f.check && v !== '' && !f.check(v);
          return (
            <div key={f.key}>
              <label htmlFor={`f-${f.key}`}>{f.label}</label>
              <input
                id={`f-${f.key}`}
                value={v}
                onChange={(e) => set({ [f.key]: e.target.value.trim() })}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={bad || undefined}
                aria-describedby={bad ? `f-${f.key}-err` : undefined}
              />
              {bad && <small id={`f-${f.key}-err`}>▲ Valeur non admise.</small>}
            </div>
          );
        })}
      </div>
      <p className="note">
        Aucun mot de passe (Wi-Fi ou SSH) n&apos;est demandé ni enregistré : il se saisit dans le
        terminal. Le profil reste dans ce navigateur.
      </p>
      <div className="row opts">
        <Segment
          label="Terminal du PC"
          value={settings.os}
          options={(Object.keys(OS_LABEL) as Os[]).map((k) => [k, OS_LABEL[k]])}
          onChange={(os) => onSettings({ ...settings, os })}
        />
        <Segment
          label="Cible SSH"
          value={settings.target}
          options={[
            ['host', 'Hostname'],
            ['ip', 'Adresse IP'],
          ]}
          onChange={(target: Target) => onSettings({ ...settings, target })}
        />
      </div>
    </section>
  );
}

function Segment<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="segwrap">
      <span className="lbl">{label}</span>
      <div className="seg">
        {options.map(([k, text]) => (
          <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function CustomTab({
  settings,
  onSettings,
  ctx,
}: {
  settings: Settings;
  onSettings: (s: Settings) => void;
  ctx: Ctx;
}) {
  const [title, setTitle] = useState('');
  const [where, setWhere] = useState<'robot' | 'pc'>('robot');
  const [cmd, setCmd] = useState('');
  const [err, setErr] = useState('');
  return (
    <div>
      <form
        className="customform"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !cmd.trim()) return setErr('Titre et commande obligatoires.');
          setErr('');
          onSettings({
            ...settings,
            custom: [
              ...settings.custom,
              { id: newId(), title: title.trim(), where, cmd: cmd.trimEnd() },
            ],
          });
          setTitle('');
          setCmd('');
        }}
      >
        <label htmlFor="c-title">Titre</label>
        <input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="c-where">S&apos;exécute sur</label>
        <select
          id="c-where"
          value={where}
          onChange={(e) => setWhere(e.target.value === 'pc' ? 'pc' : 'robot')}
        >
          <option value="robot">Robot (SSH)</option>
          <option value="pc">PC hôte</option>
        </select>
        <label htmlFor="c-cmd">Commande</label>
        <textarea
          id="c-cmd"
          rows={3}
          spellCheck={false}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          aria-describedby="c-vars"
        />
        <small id="c-vars">
          Variables du profil :{' '}
          {'{{user}} {{host}} {{ip}} {{port}} {{ssid}} {{web}} {{api}} {{service}}'}
        </small>
        <button type="submit" className="btn primary">
          Ajouter
        </button>
        {err && <small role="alert">▲ {err}</small>}
      </form>
      {settings.custom.length === 0 && <p className="note">Aucune commande personnalisée.</p>}
      {settings.custom.map((x) => (
        <div key={x.id}>
          <CommandCard item={customItem(x)} ctx={ctx} os={settings.os} />
          <ConfirmButton
            label="Supprimer"
            onConfirm={() =>
              onSettings({ ...settings, custom: settings.custom.filter((c) => c.id !== x.id) })
            }
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Aide : état de la liaison, touches, dépannage et catalogue de commandes (profil, copier, filtre
 * par terminal) d'après RoboCmd. Les commandes sont à copier : l'application n'en exécute aucune.
 * Aucun mot de passe n'est demandé ni enregistré.
 */
export function HelpDrawer(p: Props) {
  const [tab, setTab] = useState<TabKey | 'custom'>('conn');
  const [query, setQuery] = useState('');
  const [testing, setTesting] = useState(false);
  const uid = useId();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const profile =
    p.settings.profiles.find((x) => x.id === p.settings.active) ?? p.settings.profiles[0];
  const ctx = useMemo(() => buildCtx(profile, p.settings.target), [profile, p.settings.target]);
  const os = p.settings.os;
  const found = useMemo(
    () => search(query, ctx, os, p.settings.custom),
    [query, ctx, os, p.settings.custom],
  );
  const searching = query.trim() !== '';
  const tabs: [TabKey | 'custom', string][] = [...TABS, ['custom', 'Mes commandes']];

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = tabs[(n + tabs.length) % tabs.length][0];
    setTab(next);
    tabRefs.current[next]?.focus();
  };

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
      </details>
      <details className="fold">
        <summary>En cas de problème</summary>
        <dl className="keylist">
          {TROUBLE.map(([k, d]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </details>

      <section aria-labelledby="maint-h">
        <h3 id="maint-h">Maintenance</h3>
        <div className="row">
          <button type="button" className="btn" disabled aria-describedby="maint-n">
            Redémarrer le robot
          </button>
          <button type="button" className="btn" disabled aria-describedby="maint-n">
            Mettre à jour le logiciel
          </button>
        </div>
        <p id="maint-n" className="note">
          Non disponible dans l&apos;API v1.
        </p>
      </section>

      <ProfileForm settings={p.settings} onSettings={p.onSettings} />

      <section aria-labelledby="cmds-h">
        <h3 id="cmds-h">Commandes</h3>
        <label htmlFor={`${uid}-q`} className="sr">
          Rechercher une commande
        </label>
        <input
          id={`${uid}-q`}
          type="search"
          placeholder="Rechercher (ping, nmcli, scp…)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <div role="tablist" aria-label="Catégories de commandes" className="tabs2">
          {tabs.map(([k, text], i) => (
            <button
              key={k}
              ref={(el) => {
                tabRefs.current[k] = el;
              }}
              role="tab"
              type="button"
              id={`${uid}-t-${k}`}
              aria-selected={!searching && tab === k}
              aria-controls={`${uid}-panel`}
              tabIndex={tab === k ? 0 : -1}
              className="tab"
              onClick={() => {
                setQuery('');
                setTab(k);
              }}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {text}
            </button>
          ))}
        </div>
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-t-${tab}`}>
          {searching ? (
            <>
              <p className="note" role="status">
                {found.length} résultat{found.length > 1 ? 's' : ''} pour « {query.trim()} »
              </p>
              {found.map((item) => (
                <CommandCard key={item.id} item={item} ctx={ctx} os={os} />
              ))}
            </>
          ) : tab === 'custom' ? (
            <CustomTab settings={p.settings} onSettings={p.onSettings} ctx={ctx} />
          ) : (
            CATALOG[tab].map((sec) => (
              <div key={sec.title}>
                <h5>{sec.title}</h5>
                {sec.entries.map((e) =>
                  'note' in e ? (
                    <p key={e.note} className="note">
                      {e.note}
                    </p>
                  ) : (
                    <CommandCard key={e.id} item={e} ctx={ctx} os={os} />
                  ),
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </aside>
  );
}
