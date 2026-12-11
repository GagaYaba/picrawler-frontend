# picrawler-frontend

Application web de supervision, de réparation et de gestion de PiWee, robot compagnon construit sur le SunFounder PiCrawler. React 19, TypeScript, Vite et three.js ; interface en français ; objectif d'accessibilité RGAA 4.1.2 (niveau AA).

Elle appelle l'API de [picrawler-backend](https://github.com/GagaYaba/picrawler-backend). Dépôt du projet : [picrawler-control](https://github.com/GagaYaba/picrawler-control).

## Contenu

- Logo et charte graphique (`src/styles/tokens.css`).
- Modèle 3D du robot (`public/models/picrawler_rig.glb`) et scène three.js (`src/scene/`).
- Client de l'API de contrôle v1 du backend (`src/api/`) et suivi de la liaison avec le robot (`src/hooks/useRobotLink.ts`).
- Session par jeton (en mémoire seulement), état du robot, commandes de posture, de marche et de rotation, pulsation régulière.
- Arrêt d'urgence, accessible depuis toute la page, et commandes clavier.
- Aucune valeur simulée n'est affichée : une mesure absente s'affiche « — » et le robot est « non connecté » tant qu'aucune session n'est ouverte.
- Interface en noir, blanc et gris uniquement (palette dans `src/styles/tokens.css`) ; aucun état n'est indiqué par la couleur seule. Le logo et le modèle 3D restent tels quels.
- Pas de « Saluer » : le contrat de l'API n'a aucune route pour ce geste.

## Installation et lancement

```bash
npm ci
cp .env.template .env   # adapter VITE_API_URL, sans `/v1` (et VITE_MODEL_URL si besoin)
npm run dev
```

L'API du backend doit tourner pour que le robot apparaisse connecté. L'interface utilise les polices système et des icônes SVG intégrées : aucune ressource distante.

## API v1

Contrat de référence : `docs/web-services/openapi.yaml` dans [picrawler-backend](https://github.com/GagaYaba/picrawler-backend). Le client (`src/api/robotApi.ts`) ajoute le préfixe `/v1` à `VITE_API_URL` et appelle cinq routes : `GET /v1/telemetry`, `PUT /v1/posture`, `POST /v1/movements`, `PUT /v1/emergency-stop`, `PUT /v1/heartbeat`.

- Champs en camelCase. `204` sans corps pour la posture, l'arrêt d'urgence et la pulsation ; `201` avec le mouvement pour `POST /v1/movements`.
- Erreurs en `application/problem+json` : le client décide avec le champ `type` (`urn:peewee:problem:<slug>`), jamais avec `detail`, et affiche un message en français (401, 409, 422, 500).
- Aucune requête n'est rejouée automatiquement. `POST /v1/movements` n'est pas idempotent : un second essai ferait marcher le robot deux fois.
- Une mesure absente (`null`) s'affiche « — ». Aucune valeur simulée.

## Flux caméra

Le flux MJPEG de `vilib` (port 9000 de la Pi) n'est plus joignable depuis le Wi-Fi : une règle de pare-feu le bloque (anomalie A-24). L'accès passe par un tunnel SSH ouvert sur le poste de l'opératrice :

```bash
ssh <utilisateur>@<adresse de la Pi>                          # connexion SSH
ssh -N -L 9001:127.0.0.1:9000 <utilisateur>@<adresse de la Pi>  # tunnel de la caméra
```

L'adresse du flux, pour l'application, est alors `http://127.0.0.1:9001/mjpg` (jamais l'adresse de la Pi sur le port 9000). Le flux ne porte pas de jeton : il reste limité au tunnel, sans relais vidéo. Dans l'application, le panneau « Flux caméra » ne charge rien tant que l'utilisatrice n'a pas cliqué sur « Lancer le flux vidéo ». Le tiroir « Aide » reprend le catalogue de RoboCmd (connexion, réseau et Wi-Fi, diagnostic, commandes personnelles, recherche, bouton Copier) : les commandes sont composées d'après le profil actif (utilisateur, hostname, IP, ports, SSID, service) et le terminal choisi, et ne sont jamais exécutées par l'application. Aucun mot de passe (Wi-Fi ou SSH) n'est demandé ni enregistré ; les profils restent dans le navigateur, le jeton reste en mémoire.

## Pilotage au clavier et aperçu 3D

- Flèches : avancer, reculer, tourner à gauche ou à droite, partout dans la page sauf dans un champ, un curseur ou la vue 3D (où elles tournent la caméra). Une pression envoie un seul ordre ; la répétition automatique du clavier est ignorée, et un nouvel ordre n'est envoyé que lorsque le précédent est terminé.
- Z, Q, S, D : avancer, tourner à gauche, reculer, tourner à droite, seulement quand le pavé a le focus : cliquer dans le pavé (ou y arriver avec Tab) suffit. Une touche de caractère seule ne doit rien déclencher ailleurs : elle se déclencherait par erreur en tapant et gênerait la commande vocale.
- Échap : arrêt d'urgence, jamais lu comme une commande de déplacement.
- Pendant l'envoi d'un ordre, le modèle 3D le rejoue (marche, rotation, debout, assis). C'est un aperçu : le contrat v1 ne renvoie aucune position, le modèle avance donc d'après les ordres que le robot a acceptés, de façon indicative, et revient en place si l'ordre est refusé. La vue le dit (« aperçu », « position indicative »). La posture réelle vient de la télémétrie.

## Vérifications

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

La CI exécute ces commandes, puis `npm audit --omit=dev --audit-level=high`.

## Accessibilité

- Aucun raccourci clavier à caractère seul actif sur toute la page : Z, Q, S, D n'agissent que lorsqu'un bouton du pavé a le focus. Échap enclenche l'arrêt d'urgence et ne le réarme jamais.
- Liens d'évitement vers le contenu et vers l'arrêt d'urgence.
- ESLint avec `jsx-a11y` pour détecter les défauts de base.

## Branches

Le développement se fait sur `develop`. Les branches de travail (`feat/`, `fix/`, `docs/`…) partent de `develop` et sont fusionnées par pull request. `main` reçoit les versions.
