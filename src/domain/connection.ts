/**
 * Profils de connexion saisis par l'utilisatrice (lieu ou robot). Aucun secret : ni mot de passe
 * (Wi-Fi ou SSH) ni jeton, donc conservés dans le navigateur. Le jeton de l'API reste en mémoire.
 */
export type Connection = {
  id: string;
  name: string;
  user: string;
  host: string;
  ip: string;
  sshPort: string;
  /** Nom du réseau Wi-Fi (jamais son mot de passe). */
  ssid: string;
  /** Port local du tunnel de la caméra, et port du flux sur la Pi. */
  tunnelPort: string;
  cameraPort: string;
  /** Service systemd du robot. */
  service: string;
};

export type Os = 'ps' | 'cmd' | 'sh';
export type Target = 'host' | 'ip';
export type Settings = { profiles: Connection[]; active: string; os: Os; target: Target };

const KEY = 'piwee.help';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Profil vide : tout est à saisir, rien n'est inventé. */
export const blankProfile = (name = 'Nouveau profil'): Connection => ({
  id: newId(),
  name,
  user: '',
  host: '',
  ip: '',
  sshPort: '22',
  ssid: '',
  tunnelPort: '9001',
  cameraPort: '9000',
  service: '',
});

/** Seuls des caractères sûrs pour un copier-coller dans un terminal. */
export const isName = (v: string) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v);
export const isPort = (v: string) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= 65535;
export const isIp = (v: string) =>
  /^\d{1,3}(\.\d{1,3}){3}$/.test(v) && v.split('.').every((n) => Number(n) <= 255);

export function defaultSettings(): Settings {
  const p = blankProfile('Maison');
  return { profiles: [p], active: p.id, os: 'ps', target: 'host' };
}

export const activeProfile = (s: Settings): Connection =>
  s.profiles.find((p) => p.id === s.active) ?? s.profiles[0];

const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

function readProfile(raw: unknown): Connection | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const blank = blankProfile();
  const read = {} as Connection;
  for (const k of Object.keys(blank) as (keyof Connection)[]) read[k] = str(r[k], blank[k]);
  return read;
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null;
    const profiles = Array.isArray(raw?.profiles)
      ? raw.profiles.map(readProfile).filter((p): p is Connection => p !== null)
      : [];
    if (raw && profiles.length) {
      return {
        profiles,
        active: profiles.some((p) => p.id === raw.active) ? (raw.active as string) : profiles[0].id,
        os: raw.os === 'cmd' || raw.os === 'sh' ? raw.os : 'ps',
        target: raw.target === 'ip' ? 'ip' : 'host',
      };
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
