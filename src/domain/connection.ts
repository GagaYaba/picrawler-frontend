/**
 * Réglages de connexion saisis par l'utilisatrice : hôte, utilisateur et ports. Rien de secret
 * (ni mot de passe ni jeton), donc conservés dans le navigateur. Le jeton reste en mémoire.
 */
export type Connection = {
  host: string;
  user: string;
  /** Port local du tunnel de la caméra. */
  tunnelPort: string;
  /** Port du flux de la caméra sur la Pi. */
  cameraPort: string;
};

export const DEFAULT_CONNECTION: Connection = {
  host: '',
  user: '',
  tunnelPort: '9001',
  cameraPort: '9000',
};

const KEY = 'piwee.connection';

/** Seuls des caractères sûrs pour un copier-coller dans un terminal. */
export const isName = (v: string) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v);
export const isPort = (v: string) => /^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= 65535;

export function loadConnection(): Connection {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Connection> | null;
    const c = { ...DEFAULT_CONNECTION };
    for (const k of Object.keys(c) as (keyof Connection)[]) {
      if (raw && typeof raw[k] === 'string') c[k] = raw[k];
    }
    return c;
  } catch {
    return { ...DEFAULT_CONNECTION };
  }
}

export function saveConnection(c: Connection): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* stockage indisponible : les réglages restent en mémoire */
  }
}

/** Commandes documentées dans le README : connexion SSH et tunnel de la caméra. */
export function sshCommands(c: Connection): { connect: string | null; tunnel: string | null } {
  if (!isName(c.host) || !isName(c.user)) return { connect: null, tunnel: null };
  const target = `${c.user}@${c.host}`;
  return {
    connect: `ssh ${target}`,
    tunnel:
      isPort(c.tunnelPort) && isPort(c.cameraPort)
        ? `ssh -N -L ${c.tunnelPort}:127.0.0.1:${c.cameraPort} ${target}`
        : null,
  };
}

/** Adresse du flux, sur le poste de l'utilisatrice (tunnel) : jamais l'adresse de la Pi. */
export function cameraUrl(c: Connection): string | null {
  return isPort(c.tunnelPort) ? `http://127.0.0.1:${c.tunnelPort}/mjpg` : null;
}
