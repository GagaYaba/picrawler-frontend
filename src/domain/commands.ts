/**
 * Commandes de l'aide, à copier : l'application n'en exécute aucune. Elles sont composées d'après
 * le profil actif ; une valeur vide ou non sûre pour un terminal donne un champ à remplir
 * (`<utilisateur>`…). L'application ne connaît aucun mot de passe : `<mot_de_passe>` se saisit
 * dans le terminal.
 */
import { isIp, isName, isPort, type Connection, type Os, type Target } from './connection';

export type Where = 'pc' | 'robot';

export type Ctx = {
  user: string;
  /** Cible SSH choisie : hostname ou adresse IP. */
  target: string;
  host: string;
  ip: string;
  sshPort: string;
  /** Option du port SSH, vide pour le port 22. */
  port: string;
  tunnel: string;
  camera: string;
  service: string;
  ssid: string;
};

export type Command = {
  id: string;
  title: string;
  where: Where;
  desc: string;
  gen: (c: Ctx, os: Os) => string;
};
export type Section = { title: string; commands: Command[] };

const field = (v: string, ok: (v: string) => boolean, name: string) => (ok(v) ? v : `<${name}>`);

/** Guillemets sûrs pour un nom de réseau saisi à la main. */
const quote = (s: string) =>
  !s ? '"<ssid>"' : /["$`\\]/.test(s) ? `'${s.replace(/'/g, "'\\''")}'` : `"${s}"`;

export function buildCtx(p: Connection, target: Target): Ctx {
  const host = field(p.host, isName, 'hostname');
  const ip = field(p.ip, isIp, 'ip');
  const sshPort = isPort(p.sshPort) ? p.sshPort : '22';
  return {
    user: field(p.user, isName, 'utilisateur'),
    target: target === 'ip' ? ip : host,
    host,
    ip,
    sshPort,
    port: sshPort !== '22' ? ` -p ${sshPort}` : '',
    tunnel: isPort(p.tunnelPort) ? p.tunnelPort : '9001',
    camera: isPort(p.cameraPort) ? p.cameraPort : '9000',
    service: field(p.service, isName, 'service'),
    ssid: quote(p.ssid),
  };
}

const ssh = (c: Ctx) => `${c.user}@${c.target}`;
const cmd = (
  id: string,
  title: string,
  where: Where,
  desc: string,
  gen: Command['gen'],
): Command => ({ id, title, where, desc, gen });

export const SECTIONS: Section[] = [
  {
    title: 'Connexion',
    commands: [
      cmd(
        'ssh',
        'Connexion SSH',
        'pc',
        "Ouvre un shell sur le robot. Au premier accès, répondre yes à l'empreinte.",
        (c) => `ssh${c.port} ${ssh(c)}`,
      ),
      cmd(
        'tunnel',
        'Tunnel de la caméra',
        'pc',
        "Rend le flux de la caméra joignable sur le port local lu par l'application. Laisser la fenêtre ouverte.",
        (c) => `ssh -N -L ${c.tunnel}:127.0.0.1:${c.camera}${c.port} ${ssh(c)}`,
      ),
    ],
  },
  {
    title: 'Wi-Fi (sur le robot)',
    commands: [
      cmd(
        'wifi',
        'Reconnexion Wi-Fi',
        'robot',
        'Reconnecte le réseau enregistré. La session SSH peut se couper.',
        (c) => `sudo nmcli connection up ${c.ssid}`,
      ),
      cmd(
        'ip',
        'Adresse IP actuelle',
        'robot',
        'Liste les adresses du robot (Wi-Fi, Ethernet).',
        () => 'hostname -I',
      ),
    ],
  },
  {
    title: 'Diagnostic',
    commands: [
      cmd(
        'ping',
        'Test de joignabilité (ping)',
        'pc',
        'Teste la résolution du nom et la joignabilité.',
        (c, os) => `ping ${os === 'sh' ? '-c' : '-n'} 4 ${c.target}`,
      ),
      cmd(
        'port',
        'Le port SSH est-il ouvert ?',
        'pc',
        'Teste la connexion TCP sur le port SSH.',
        (c, os) => {
          return os === 'sh'
            ? `nc -zv ${c.ip} ${c.sshPort}`
            : `powershell -c "Test-NetConnection ${c.ip} -Port ${c.sshPort}"`;
        },
      ),
      cmd(
        'service',
        'Redémarrer le service',
        'robot',
        'Relance le programme sans redémarrer le robot.',
        (c) => `sudo systemctl restart ${c.service}`,
      ),
      cmd(
        'journal',
        'Journaux du service',
        'robot',
        '100 dernières lignes ; remplacer -n 100 par -f pour suivre en direct.',
        (c) => `journalctl -u ${c.service} -n 100 --no-pager`,
      ),
      cmd(
        'temp',
        'Température du processeur',
        'robot',
        'Le Pi bride ses performances en cas de surchauffe.',
        () => 'vcgencmd measure_temp',
      ),
      cmd(
        'throttled',
        'Sous-tension et bridage',
        'robot',
        '0x0 : tout va bien. Toute autre valeur indique une sous-tension ou un bridage.',
        () => 'vcgencmd get_throttled',
      ),
    ],
  },
];
