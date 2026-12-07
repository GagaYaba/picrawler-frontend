# picrawler-frontend

Application web de supervision, de réparation et de gestion du robot compagnon PeeWee (SunFounder PiCrawler). React, TypeScript, Vite. Objectif d'accessibilité : RGAA 4.1.2 (niveau AA).

État : coquille. Elle contient le logo, la charte (`src/styles/tokens.css`), le modèle 3D du robot (`public/models/picrawler_rig.glb`), le client de l'API du backend et l'arrêt d'urgence local. Les écrans de l'application restent à réaliser. Aucune valeur simulée n'est affichée : le robot est « non connecté » tant que le backend ne fournit pas de mesure.

Dépôts liés : [picrawler-control](https://github.com/GagaYaba/picrawler-control) (documentation et décisions), [picrawler-backend](https://github.com/GagaYaba/picrawler-backend) (API appelée par l'application).

L'historique de l'ancien scénario (simulation, robot à distance, plan de montage) est conservé sous le tag `archive-telepresence`.

## Installation et lancement

```bash
npm ci
cp .env.template .env   # adapter VITE_API_URL (et VITE_MODEL_URL si besoin)
npm run dev
```

Prérequis : Node.js et npm `[À VÉRIFIER : version minimale]`. L'API du backend doit tourner pour que le robot apparaisse connecté.

Les polices (Oswald, Newsreader) sont hébergées localement via les paquets `@fontsource` : aucune requête vers un service externe.

## Vérifications

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

La CI exécute ces commandes, puis `npm audit --omit=dev --audit-level=high`.

## Branches

La branche par défaut affichée par GitHub est `main` ; le développement se fait sur `develop`. Les branches de travail (`feat/`, `fix/`, `docs/`…) partent de `develop` et sont fusionnées par pull request. `main` reçoit les versions.

## Accessibilité

- Aucun raccourci clavier à caractère seul. Échap enclenche l'arrêt d'urgence, il ne le réarme jamais.
- Liens d'évitement vers le contenu et vers l'arrêt d'urgence.
- ESLint avec `jsx-a11y` pour détecter les défauts de base ; ne remplace pas un audit RGAA `[À RÉALISER]`.
