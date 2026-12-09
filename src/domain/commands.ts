/**
 * Catalogue de commandes de l'aide (reprise de RoboCmd) : texte à copier, jamais exécuté par
 * l'application. Les valeurs viennent du profil actif ; une valeur vide ou non sûre pour un
 * terminal donne un champ à remplir (`<utilisateur>`…). Aucun mot de passe n'est connu de
 * l'application : `<mot_de_passe>` reste à saisir dans le terminal.
 */
import {
  isIp,
  isName,
  isPort,
  type Connection,
  type CustomCommand,
  type Os,
  type Target,
} from './connection';

export type Where = 'pc' | 'robot' | 'file';
export type TabKey = 'conn' | 'net' | 'diag';

export type Ctx = {
  /** Utilisateur, hôte, hôte en .local, IP, port SSH. */
  u: string;
  h: string;
  hl: string;
  ip: string;
  port: string;
  /** Port du flux caméra sur la Pi, port local du tunnel, port de l'API. */
  web: string;
  tunnel: string;
  api: string;
  svc: string;
  subnet: string;
  ssidq: string;
  passq: string;
  target: Target;
};

export type Item = {
  id: string;
  title: string;
  desc?: string;
  where: Where;
  warn?: string;
  gen: (c: Ctx, os: Os) => string;
};
export type Section = { title: string; entries: (Item | { note: string })[] };

const placeholder = (name: string) => `<${name}>`;

/** Guillemets sûrs pour un nom de réseau saisi à la main. */
function quote(s: string, ph: string): string {
  if (!s) return `"${placeholder(ph)}"`;
  if (/["$`\\]/.test(s)) return `'${s.replace(/'/g, "'\\''")}'`;
  return `"${s}"`;
}

export function buildCtx(p: Connection, target: Target): Ctx {
  const host = isName(p.host) ? p.host : '';
  const ip = isIp(p.ip) ? p.ip : '';
  const m = /^(\d+\.\d+\.\d+)\.\d+$/.exec(ip);
  return {
    u: isName(p.user) ? p.user : placeholder('utilisateur'),
    h: host || placeholder('hostname'),
    hl: host
      ? /\.local$/i.test(host)
        ? host
        : `${host}.local`
      : placeholder('hostname') + '.local',
    ip: ip || placeholder('ip'),
    port: isPort(p.sshPort) ? p.sshPort : '22',
    web: isPort(p.cameraPort) ? p.cameraPort : '9000',
    tunnel: isPort(p.tunnelPort) ? p.tunnelPort : '9001',
    api: isPort(p.apiPort) ? p.apiPort : '8000',
    svc: isName(p.service) ? p.service : placeholder('service'),
    subnet: m ? m[1] : '192.168.1',
    ssidq: quote(p.ssid, 'ssid'),
    passq: quote('', 'mot_de_passe'),
    target,
  };
}

const T = (c: Ctx) => (c.target === 'ip' ? c.ip : c.h);
const sp = (c: Ctx) => (c.port !== '22' ? ` -p ${c.port}` : '');
const cpf = (c: Ctx) => (c.port !== '22' ? ` -P ${c.port}` : '');
type ByOs = { sh?: string; ps?: string; cmd?: string; win?: string };
const V = (os: Os, o: ByOs): string =>
  os === 'sh'
    ? (o.sh ?? '')
    : os === 'ps'
      ? (o.ps ?? o.win ?? o.sh ?? '')
      : (o.cmd ?? o.win ?? o.sh ?? '');

const it = (
  id: string,
  title: string,
  where: Where,
  gen: Item['gen'],
  desc?: string,
  warn?: string,
): Item => ({ id, title, where, gen, desc, warn });

const MAC_PI = 'b8:27:eb|dc:a6:32|e4:5f:01|d8:3a:dd|2c:cf:67|28:cd:c1';

export const TABS: [TabKey, string][] = [
  ['conn', 'Connexion'],
  ['net', 'Réseau / Wi-Fi'],
  ['diag', 'Diagnostic'],
];

export const CATALOG: Record<TabKey, Section[]> = {
  conn: [
    {
      title: 'Connexion SSH',
      entries: [
        it(
          'ssh',
          'Connexion SSH classique',
          'pc',
          (c) => `ssh ${c.u}@${T(c)}${sp(c)}`,
          "Ouvre un shell sur le robot (cible choisie ci-dessus). Au premier accès, répondre yes à l'empreinte.",
        ),
        it(
          'ssh-local',
          'Connexion par hostname mDNS (.local)',
          'pc',
          (c) => `ssh ${c.u}@${c.hl}${sp(c)}`,
          "Sans connaître l'IP, si le PC et le robot sont sur le même réseau.",
        ),
        it(
          'ssh-ip',
          'Connexion par adresse IP',
          'pc',
          (c) => `ssh ${c.u}@${c.ip}${sp(c)}`,
          "Plus fiable quand le mDNS ne répond pas (réseaux d'école, partages de connexion).",
        ),
        it(
          'ssh-v',
          'Connexion verbeuse (débogage)',
          'pc',
          (c) => `ssh -v ${c.u}@${T(c)}${sp(c)}`,
          'Affiche la négociation : -vv ou -vvv pour plus de détails.',
        ),
        it(
          'ssh-one',
          'Exécuter une seule commande à distance',
          'pc',
          (c) => `ssh ${c.u}@${T(c)}${sp(c)} "vcgencmd measure_temp"`,
          'Lance la commande sur le robot puis revient au PC.',
        ),
        it(
          'keygen',
          'Générer une clé SSH (une seule fois)',
          'pc',
          () => 'ssh-keygen -t ed25519',
          'Crée ~/.ssh/id_ed25519 ; valider avec Entrée.',
        ),
        it(
          'copy-id',
          'Copier ta clé sur le robot (connexion sans mot de passe)',
          'pc',
          (c, os) => {
            const pp = sp(c);
            return V(os, {
              sh: `ssh-copy-id${pp} ${c.u}@${T(c)}`,
              ps: `Get-Content $env:USERPROFILE\\.ssh\\id_ed25519.pub | ssh${pp} ${c.u}@${T(c)} "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"`,
              cmd: `type %USERPROFILE%\\.ssh\\id_ed25519.pub | ssh${pp} ${c.u}@${T(c)} "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"`,
            });
          },
          "Ajoute la clé publique à ~/.ssh/authorized_keys du robot. Le mot de passe est demandé par le terminal, jamais par l'application.",
        ),
        it(
          'config',
          'Raccourci « ssh robot » (fichier ~/.ssh/config)',
          'file',
          (c, os) => {
            const path = os === 'sh' ? '~/.ssh/config' : '%USERPROFILE%\\.ssh\\config';
            return `# À ajouter dans ${path}\nHost robot\n    HostName ${T(c)}\n    User ${c.u}\n    Port ${c.port}`;
          },
          'Puis il suffit de taper : ssh robot',
        ),
      ],
    },
    {
      title: 'Flux caméra et API (tunnels)',
      entries: [
        it(
          'tunnel',
          'Tunnel SSH de la caméra',
          'pc',
          (c) => `ssh -N -L ${c.tunnel}:127.0.0.1:${c.web}${sp(c)} ${c.u}@${T(c)}`,
          "Le flux de la caméra (port de la Pi) devient joignable sur le port local du tunnel, celui que lit l'application. Laisser la fenêtre ouverte.",
        ),
        it(
          'tunnel-bg',
          'Tunnel en arrière-plan',
          'pc',
          (c) => `ssh -f -N -L ${c.tunnel}:127.0.0.1:${c.web}${sp(c)} ${c.u}@${T(c)}`,
          "-f détache le tunnel ; l'arrêter ensuite en tuant le processus ssh.",
        ),
        it(
          'cam-open',
          'Ouvrir le flux caméra dans le navigateur',
          'pc',
          (c, os) => {
            const u = `http://127.0.0.1:${c.tunnel}/mjpg`;
            return V(os, {
              sh: `open ${u}  # macOS\nxdg-open ${u}  # Linux`,
              ps: `Start-Process "${u}"`,
              cmd: `start ${u}`,
            });
          },
          'À lancer dans un second terminal, tunnel actif.',
        ),
        it(
          'tunnel-api',
          "Tunnel SSH vers l'API du backend",
          'pc',
          (c) => `ssh -N -L ${c.api}:127.0.0.1:${c.api}${sp(c)} ${c.u}@${T(c)}`,
          "Donne accès à l'API depuis le PC si elle tourne sur le robot.",
        ),
      ],
    },
    {
      title: 'Transfert de fichiers (scp)',
      entries: [
        it(
          'scp-up',
          'Envoyer un fichier vers le robot',
          'pc',
          (c, os) =>
            `scp${cpf(c)} ${os === 'sh' ? './mon_script.py' : '.\\mon_script.py'} ${c.u}@${T(c)}:~/`,
          'Copie un fichier du PC vers le dossier personnel du robot.',
        ),
        it(
          'scp-up-dir',
          'Envoyer un dossier complet',
          'pc',
          (c, os) =>
            `scp -r${cpf(c)} ${os === 'sh' ? './mon_projet' : '.\\mon_projet'} ${c.u}@${T(c)}:~/`,
          '-r copie récursivement.',
        ),
        it(
          'scp-down',
          'Récupérer un fichier depuis le robot',
          'pc',
          (c) => `scp${cpf(c)} ${c.u}@${T(c)}:~/mon_fichier.log .`,
          'Copie vers le dossier courant du PC.',
        ),
        it(
          'scp-down-dir',
          'Récupérer un dossier (journaux, mesures)',
          'pc',
          (c, os) =>
            `scp -r${cpf(c)} ${c.u}@${T(c)}:~/logs ${os === 'sh' ? './logs-robot' : '.\\logs-robot'}`,
          'Copie le dossier du robot dans un dossier local.',
        ),
      ],
    },
  ],
  net: [
    {
      title: 'État du réseau (sur le robot)',
      entries: [
        {
          note: "Ces commandes se lancent sur le robot : se connecter d'abord en SSH (onglet Connexion).",
        },
        it(
          'ip',
          "Afficher l'adresse IP actuelle",
          'robot',
          () => 'hostname -I',
          'Liste toutes les IP du robot (Wi-Fi, Ethernet).',
        ),
        it(
          'ip-pc',
          'IP actuelle depuis le PC, en une ligne',
          'pc',
          (c) => `ssh ${c.u}@${T(c)}${sp(c)} hostname -I`,
          "Se connecte, affiche l'IP et se déconnecte.",
        ),
        it(
          'ip-br',
          'Détail des interfaces',
          'robot',
          () => 'ip -4 -br addr',
          'État et adresse de chaque interface (wlan0, eth0).',
        ),
        it(
          'ssid',
          'Nom du Wi-Fi connecté',
          'robot',
          () => 'iwgetid -r',
          'Affiche le SSID courant.',
        ),
        it(
          'nm-list',
          'Réseaux enregistrés et priorité',
          'robot',
          () => 'nmcli -f NAME,TYPE,AUTOCONNECT,AUTOCONNECT-PRIORITY connection show',
          'Plus la priorité est grande, plus le réseau est essayé tôt.',
        ),
      ],
    },
    {
      title: 'Changer de lieu / de Wi-Fi (NetworkManager)',
      entries: [
        it(
          'scan',
          'Scanner les réseaux disponibles',
          'robot',
          () => 'sudo nmcli dev wifi rescan && nmcli dev wifi list',
          'Nouveau scan, puis SSID, signal et sécurité.',
        ),
        it(
          'wifi',
          'Se connecter à un nouveau Wi-Fi (et l’enregistrer)',
          'robot',
          (c) => `sudo nmcli dev wifi connect ${c.ssidq} password ${c.passq}`,
          'Une coupure SSH est normale si le réseau change. Saisir le mot de passe à la place de <mot_de_passe> dans le terminal.',
        ),
        it(
          'wifi-hidden',
          'Réseau Wi-Fi masqué',
          'robot',
          (c) => `sudo nmcli dev wifi connect ${c.ssidq} password ${c.passq} hidden yes`,
          'Même chose pour un SSID non diffusé.',
        ),
        it(
          'prio',
          'Prioriser un réseau',
          'robot',
          (c) => `sudo nmcli connection modify ${c.ssidq} connection.autoconnect-priority 10`,
          'Valeur plus haute : préféré au réseau habituel (défaut 0).',
        ),
        it(
          'forget',
          'Oublier un réseau',
          'robot',
          (c) => `sudo nmcli connection delete ${c.ssidq}`,
          'Supprime le profil enregistré.',
        ),
        it(
          'up',
          'Forcer la reconnexion à un réseau',
          'robot',
          (c) => `sudo nmcli connection up ${c.ssidq}`,
        ),
        it(
          'radio',
          'Couper puis rallumer la radio Wi-Fi',
          'robot',
          () => 'sudo nmcli radio wifi off && sudo nmcli radio wifi on',
          'Utile quand le Wi-Fi reste bloqué sans IP.',
        ),
        it(
          'nm-restart',
          'Redémarrer NetworkManager',
          'robot',
          () => 'sudo systemctl restart NetworkManager',
          'Dernier recours avant un redémarrage.',
          'La connexion SSH sera interrompue.',
        ),
      ],
    },
    {
      title: 'Alternative : raspi-config',
      entries: [
        it(
          'country',
          'Définir le pays Wi-Fi (nécessaire pour activer la radio)',
          'robot',
          () => 'sudo raspi-config nonint do_wifi_country FR',
          'Code pays à 2 lettres.',
        ),
        it(
          'raspi',
          'Configurer le Wi-Fi en une commande',
          'robot',
          (c) => `sudo raspi-config nonint do_wifi_ssid_passphrase ${c.ssidq} ${c.passq}`,
          'Équivalent non interactif de raspi-config.',
        ),
        it(
          'raspi-menu',
          'Menu interactif',
          'robot',
          () => 'sudo raspi-config',
          '1 System Options, puis S1 Wireless LAN.',
        ),
      ],
    },
    {
      title: 'Plan B sans écran',
      entries: [
        {
          note: "Le plus fiable : Raspberry Pi Imager, « Modifier les réglages » avant d'écrire la carte (nom d'hôte, utilisateur, SSH, Wi-Fi, pays). Les fichiers ci-dessous se déposent sur la partition « bootfs » de la carte SD insérée dans le PC.",
        },
        it(
          'ssh-file',
          'Activer SSH depuis la carte SD',
          'pc',
          (_c, os) =>
            V(os, {
              sh: 'touch /Volumes/bootfs/ssh  # macOS\ntouch /media/$USER/bootfs/ssh  # Linux',
              ps: 'New-Item -ItemType File D:\\ssh',
              cmd: 'type nul > D:\\ssh',
            }),
          'Crée un fichier vide nommé ssh à la racine de la partition boot. Remplacer D: par la lettre de la carte.',
        ),
        it(
          'eth',
          'Câble Ethernet direct PC et robot',
          'pc',
          (c) => `ssh ${c.u}@${c.hl}${sp(c)}`,
          'Attendre environ une minute : les deux machines prennent une adresse locale 169.254.x.x.',
        ),
        it(
          'arp-169',
          "Trouver l'IP du robot en câble direct",
          'pc',
          (_c, os) =>
            V(os, {
              sh: 'arp -a | grep 169.254',
              ps: 'arp -a | Select-String "169\\.254"',
              cmd: 'arp -a | findstr 169.254',
            }),
          'Cherche les adresses locales 169.254.x.x dans la table ARP (pinguer le hostname avant).',
        ),
        {
          note: "Plages habituelles d'un partage de connexion : Windows 192.168.137.x, macOS 192.168.2.x, iPhone 172.20.10.x, Android 192.168.43.x (variable selon le modèle).",
        },
      ],
    },
  ],
  diag: [
    {
      title: 'Robot introuvable sur le réseau',
      entries: [
        it(
          'ping-h',
          'Ping du hostname',
          'pc',
          (c, os) => (os === 'sh' ? `ping -c 4 ${c.h}` : `ping -n 4 ${c.h}`),
          'Teste la résolution du nom et la joignabilité.',
        ),
        it(
          'ping-ip',
          "Ping de l'adresse IP",
          'pc',
          (c, os) => (os === 'sh' ? `ping -c 4 ${c.ip}` : `ping -n 4 ${c.ip}`),
          "Si l'IP répond mais pas le hostname : problème de nom (mDNS).",
        ),
        it(
          'port',
          'Le port SSH est-il ouvert ?',
          'pc',
          (c, os) =>
            V(os, {
              sh: `nc -zv ${c.ip} ${c.port}`,
              ps: `Test-NetConnection ${c.ip} -Port ${c.port}`,
              cmd: `powershell -c "Test-NetConnection ${c.ip} -Port ${c.port}"`,
            }),
          'Teste la connexion TCP sur le port SSH.',
        ),
        it(
          'scan-net',
          'Scanner le réseau et afficher la table ARP',
          'pc',
          (c, os) =>
            V(os, {
              sh: `nmap -p ${c.port} --open ${c.subnet}.0/24`,
              ps: `1..254 | ForEach-Object { ping -n 1 -w 150 "${c.subnet}.$_" | Out-Null }; arp -a`,
              cmd: `for /L %i in (1,1,254) do @ping -n 1 -w 150 ${c.subnet}.%i >nul\narp -a`,
            }),
          "Sous-réseau déduit de l'IP du profil.",
        ),
        it(
          'arp',
          'Afficher la table ARP',
          'pc',
          () => 'arp -a',
          'Appareils récemment contactés (IP et adresse MAC).',
        ),
        it(
          'arp-pi',
          'Repérer un Raspberry Pi dans la table ARP',
          'pc',
          (_c, os) =>
            V(os, {
              sh: `arp -a | grep -i -E "${MAC_PI}"`,
              ps: 'arp -a | Select-String -Pattern "b8-27-eb|dc-a6-32|e4-5f-01|d8-3a-dd|2c-cf-67|28-cd-c1"',
              cmd: 'arp -a | findstr /i "b8-27-eb dc-a6-32 e4-5f-01 d8-3a-dd 2c-cf-67 28-cd-c1"',
            }),
          'Filtre sur les préfixes constructeur Raspberry Pi.',
        ),
        it(
          'mdns',
          'Chercher le robot par mDNS (services SSH)',
          'pc',
          (_c, os) =>
            V(os, {
              sh: 'dns-sd -B _ssh._tcp  # macOS\navahi-browse -rt _ssh._tcp  # Linux',
              win: 'dns-sd -B _ssh._tcp',
            }),
          'Ctrl+C pour arrêter. Windows : nécessite Bonjour.',
        ),
        it(
          'resolve',
          'Résoudre le hostname .local',
          'pc',
          (c, os) =>
            V(os, {
              sh: `dns-sd -G v4 ${c.hl}  # macOS\navahi-resolve -n ${c.hl}  # Linux`,
              win: `dns-sd -G v4 ${c.hl}\nping -4 -n 1 ${c.hl}`,
            }),
          "Donne l'adresse IP annoncée par le robot.",
        ),
        it(
          'flush',
          'Vider le cache DNS / mDNS du PC',
          'pc',
          (_c, os) =>
            V(os, {
              sh: 'sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder  # macOS\nresolvectl flush-caches  # Linux',
              win: 'ipconfig /flushdns',
            }),
          "Quand l'ancienne IP reste en mémoire après un changement de réseau.",
        ),
        it(
          'myip',
          'Voir sa propre adresse IP (PC)',
          'pc',
          (_c, os) =>
            V(os, {
              sh: 'ifconfig | grep "inet "  # macOS\nip -4 -br addr  # Linux',
              win: 'ipconfig',
            }),
          'Pour vérifier que le PC est dans le même sous-réseau que le robot.',
        ),
      ],
    },
    {
      title: 'Conflit de clé SSH (après réinstallation du système)',
      entries: [
        {
          note: "Symptôme : « REMOTE HOST IDENTIFICATION HAS CHANGED ». Le robot a une nouvelle clé : supprimer l'ancienne empreinte du PC.",
        },
        it(
          'kh-ip',
          "Supprimer l'ancienne clé, par IP",
          'pc',
          (c) =>
            c.port !== '22' ? `ssh-keygen -R "[${c.ip}]:${c.port}"` : `ssh-keygen -R ${c.ip}`,
          'Retire l’entrée de ~/.ssh/known_hosts.',
        ),
        it(
          'kh-host',
          "Supprimer l'ancienne clé, par hostname",
          'pc',
          (c) => (c.port !== '22' ? `ssh-keygen -R "[${c.h}]:${c.port}"` : `ssh-keygen -R ${c.h}`),
          'Le nom a sa propre entrée.',
        ),
      ],
    },
    {
      title: 'Services, processus et caméra (sur le robot)',
      entries: [
        it('svc-ssh', 'État du service SSH', 'robot', () => 'systemctl status ssh --no-pager'),
        it(
          'svc-ssh-on',
          'Activer et démarrer SSH',
          'robot',
          () => 'sudo systemctl enable --now ssh',
          'À faire depuis la console locale si SSH est désactivé.',
        ),
        it(
          'svc',
          'État de ton service',
          'robot',
          (c) => `systemctl status ${c.svc} --no-pager`,
          'Le nom se règle dans « Service systemd » du profil.',
        ),
        it(
          'svc-restart',
          'Redémarrer ton service',
          'robot',
          (c) => `sudo systemctl restart ${c.svc}`,
          'Relance le programme sans redémarrer le robot.',
        ),
        it(
          'svc-log',
          'Derniers journaux du service',
          'robot',
          (c) => `journalctl -u ${c.svc} -n 100 --no-pager`,
          '100 dernières lignes ; remplacer -n 100 par -f pour suivre en direct.',
        ),
        it('failed', 'Services en échec', 'robot', () => 'systemctl --failed'),
        it(
          'err',
          'Erreurs système depuis le dernier démarrage',
          'robot',
          () => 'journalctl -b -p err --no-pager',
        ),
        it(
          'pgrep',
          'Lister les processus Python',
          'robot',
          () => 'pgrep -af python',
          'Identifie un script resté bloqué.',
        ),
        it(
          'pkill',
          'Arrêter un processus Python bloqué',
          'robot',
          () => 'pkill -f python',
          'Arrête tous les processus dont la commande contient « python ».',
          'Coupe aussi les autres scripts Python. Utiliser pkill -f nom_du_script.py pour cibler.',
        ),
        it(
          'video',
          'Qui utilise la caméra ?',
          'robot',
          () => 'ls /dev/video*\nsudo fuser -v /dev/video0',
          'Un processus qui garde /dev/video0 empêche tout autre accès.',
        ),
        it(
          'port-web',
          'Qui occupe le port du flux ?',
          'robot',
          (c) => `sudo ss -tlnp | grep ":${c.web}"`,
          'Utile quand le flux caméra refuse de démarrer.',
        ),
        it(
          'port-api',
          "Qui occupe le port de l'API ?",
          'robot',
          (c) => `sudo ss -tlnp | grep ":${c.api}"`,
        ),
      ],
    },
    {
      title: 'Charge, température et alimentation (sur le robot)',
      entries: [
        it(
          'temp',
          'Température du processeur',
          'robot',
          () => 'vcgencmd measure_temp',
          'Le Pi bride ses performances en cas de surchauffe.',
        ),
        it(
          'throttled',
          'Sous-tension et bridage',
          'robot',
          () => 'vcgencmd get_throttled',
          '0x0 : tout va bien. Toute autre valeur indique une sous-tension ou un bridage, actuel ou passé.',
        ),
        it(
          'dmesg',
          'Messages de sous-tension dans le noyau',
          'robot',
          () => 'dmesg | grep -i -E "under-voltage|throttl"',
          'Confirme une batterie faible ou une alimentation insuffisante.',
        ),
        it(
          'battery',
          'Tension de la batterie (Robot HAT)',
          'robot',
          () => 'python3 -c "from robot_hat import utils; print(utils.get_battery_voltage())"',
          'Lit la tension en volts avec la bibliothèque SunFounder robot_hat.',
        ),
        it(
          'i2c',
          'Détecter le Robot HAT sur le bus I²C',
          'robot',
          () => 'sudo i2cdetect -y 1',
          'Le HAT doit apparaître dans le tableau.',
        ),
        it('htop', 'Moniteur de ressources', 'robot', () => 'htop', 'q pour quitter.'),
        it(
          'sys',
          'Mémoire, disque, durée de fonctionnement',
          'robot',
          () => 'free -h\ndf -h /\nuptime',
        ),
      ],
    },
    {
      title: 'Alimentation et redémarrage propre (sur le robot)',
      entries: [
        it(
          'reboot',
          'Redémarrer le robot',
          'robot',
          () => 'sudo reboot',
          'Redémarrage propre ; la session SSH se ferme.',
        ),
        it(
          'halt',
          'Éteindre le robot',
          'robot',
          () => 'sudo shutdown -h now',
          'Arrêt propre du système.',
          "Attendre l'arrêt complet avant de couper la batterie.",
        ),
        it(
          'halt5',
          'Éteindre dans 5 minutes',
          'robot',
          () => 'sudo shutdown -h +5',
          'Laisse le temps de poser le robot.',
        ),
        it('halt-cancel', 'Annuler un arrêt programmé', 'robot', () => 'sudo shutdown -c'),
      ],
    },
  ],
};

/** Remplace `{{user}}`, `{{host}}`, `{{ip}}`, `{{port}}`, `{{ssid}}`, `{{web}}`, `{{api}}`, `{{service}}`. */
export function fillCustom(cmd: string, c: Ctx): string {
  const map: Record<string, string> = {
    user: c.u,
    host: c.h,
    ip: c.ip,
    port: c.port,
    ssid: c.ssidq,
    web: c.web,
    api: c.api,
    service: c.svc,
  };
  return cmd.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => (k in map ? map[k] : m));
}

export function customItem(x: CustomCommand): Item {
  return {
    id: x.id,
    title: x.title,
    where: x.where,
    gen: (c) => fillCustom(x.cmd, c),
  };
}

/** Recherche dans le titre, la description, la section et la commande générée. */
export function search(query: string, c: Ctx, os: Os, custom: CustomCommand[]): Item[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const all: [Item, string][] = [];
  for (const [key] of TABS) {
    for (const sec of CATALOG[key]) {
      for (const e of sec.entries) if ('gen' in e) all.push([e, sec.title]);
    }
  }
  for (const x of custom) all.push([customItem(x), 'Mes commandes']);
  return all
    .filter(([i, sec]) => {
      const hay = `${i.title} ${i.desc ?? ''} ${sec} ${i.gen(c, os)}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .map(([i]) => i);
}
