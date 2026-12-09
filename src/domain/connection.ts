/**
 * Profils de connexion saisis par l'utilisatrice (lieu ou robot) : utilisateur, hôte, IP, ports,
 * SSID. Aucun secret : ni mot de passe (Wi-Fi ou SSH) ni jeton, donc conservés dans le navigateur.
 * Le jeton de l'API reste en mémoire.
 */
export type Connection = {
  id: string;
  name: string;
  user: string;
  host: string;
  ip: string;
  /** Port SSH du robot. */
  sshPort: string;
  /** Nom du réseau Wi-Fi (jamais son mot de passe). */
  ssid: string;
  /** Port local du tunnel de la caméra. */
  tunnelPort: string;
  /** Port du flux de la caméra sur la Pi. */
  cameraPort: string;
  /** Port de l'API du backend. */
  apiPort: string;
  /** Service systemd du robot. */
  service: string;
};

export type Os = 'ps' | 'cmd' | 'sh';
export type Target = 'host' | 'ip';

/** Commande saisie par l'utilisatrice : `{{user}}`, `{{host}}`… sont remplacés par le profil. */
export type CustomCommand = {
  id: string;
  title: string;
  where: 'pc' | 'robot';
  cmd: string;
};

export type Settings = {
  profiles: Connection[];
  active: string;
  os: Os;
  target: Target;
  custom: CustomCommand[];
};

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const blankConnection = (name = 'Nouveau profil'): Connection => ({
  id: newId(),
  name,
  user: '',
  host: '',
  ip: '',
  sshPort: '22',
  ssid: '',
  tunnelPort: '9001',
  cameraPort: '9000',
  apiPort: '8000',
  service: '',
});

/** Valeur de départ, sans donnée inventée : tout est à saisir. */
export const DEFAULT_CONNECTION: Connection = { ...blankConnection('Profil'), id: 'default' };

const KEY = 'piwee.help';
const OLD_KEY = 'piwee.connection';

/** Seuls des caractères sûrs pour un copier-coller dans un terminal. */
export const isName = (v: string) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v);
export const isPort = (v: string) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= 65535;
export const isIp = (v: string) =>
  /^\d{1,3}(\.\d{1,3}){3}$/.test(v) && v.split('.').every((n) => Number(n) <= 255);

const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

function readProfile(raw: unknown): Connection | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const b = blankConnection();
  return {
    id: str(r.id, b.id),
    name: str(r.name, 'Profil'),
    user: str(r.user, ''),
    host: str(r.host, ''),
    ip: str(r.ip, ''),
    sshPort: str(r.sshPort, b.sshPort),
    ssid: str(r.ssid, ''),
    tunnelPort: str(r.tunnelPort, b.tunnelPort),
    cameraPort: str(r.cameraPort, b.cameraPort),
    apiPort: str(r.apiPort, b.apiPort),
    service: str(r.service, ''),
  };
}

export function defaultSettings(): Settings {
  const p = blankConnection('Maison');
  return { profiles: [p], active: p.id, os: 'ps', target: 'host', custom: [] };
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null;
    const profiles = Array.isArray(raw?.profiles)
      ? raw.profiles.map(readProfile).filter((p): p is Connection => p !== null)
      : [];
    if (raw && profiles.length) {
      const custom = Array.isArray(raw.custom)
        ? raw.custom
            .filter(
              (c): c is Record<string, unknown> =>
                !!c && typeof c === 'object' && typeof (c as { cmd?: unknown }).cmd === 'string',
            )
            .map((c) => ({
              id: str(c.id, newId()),
              title: str(c.title, '(sans titre)'),
              where: c.where === 'pc' ? ('pc' as const) : ('robot' as const),
              cmd: str(c.cmd, ''),
            }))
        : [];
      const active = profiles.some((p) => p.id === raw.active)
        ? (raw.active as string)
        : profiles[0].id;
      return {
        profiles,
        active,
        os: raw.os === 'cmd' || raw.os === 'sh' ? raw.os : 'ps',
        target: raw.target === 'ip' ? 'ip' : 'host',
        custom,
      };
    }
    // Ancien réglage unique : repris comme premier profil.
    const old = readProfile(JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null'));
    if (old) {
      return { ...defaultSettings(), profiles: [{ ...old, name: 'Maison' }], active: old.id };
    }
  } catch {
    /* stockage illisible : valeurs de départ */
  }
  return defaultSettings();
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* stockage indisponible : les réglages restent en mémoire */
  }
}

/** Adresse du flux, sur le poste de l'utilisatrice (tunnel) : jamais l'adresse de la Pi. */
export function cameraUrl(c: Connection): string | null {
  return isPort(c.tunnelPort) ? `http://127.0.0.1:${c.tunnelPort}/mjpg` : null;
}
