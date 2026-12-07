# picrawler-frontend

Application web de supervision, de réparation et de gestion de PeeWee, robot compagnon construit sur le SunFounder PiCrawler. React 19, TypeScript, Vite et three.js ; interface en français ; objectif d'accessibilité RGAA 4.1.2 (niveau AA).

Elle appelle l'API de [picrawler-backend](https://github.com/GagaYaba/picrawler-backend). Dépôt du projet : [picrawler-control](https://github.com/GagaYaba/picrawler-control).

## Contenu

- Logo et charte graphique (`src/styles/tokens.css`).
- Modèle 3D du robot (`public/models/picrawler_rig.glb`) et scène three.js (`src/scene/`).
- Client de l'API du backend (`src/api/`) et suivi de la liaison avec le robot (`src/hooks/useRobotLink.ts`).
- Arrêt d'urgence, accessible depuis toute la page, et commandes clavier.
- Aucune valeur simulée n'est affichée : une mesure absente s'affiche « — » et le robot est « non connecté » tant que le backend ne fournit pas de mesure.

## Installation et lancement

```bash
npm ci
cp .env.template .env   # adapter VITE_API_URL (et VITE_MODEL_URL si besoin)
npm run dev
```

L'API du backend doit tourner pour que le robot apparaisse connecté. Les polices (Oswald, Newsreader) sont hébergées localement via les paquets `@fontsource` : aucune requête vers un service externe.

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

- Aucun raccourci clavier à caractère seul. Échap enclenche l'arrêt d'urgence et ne le réarme jamais.
- Liens d'évitement vers le contenu et vers l'arrêt d'urgence.
- ESLint avec `jsx-a11y` pour détecter les défauts de base.

## Branches

Le développement se fait sur `develop`. Les branches de travail (`feat/`, `fix/`, `docs/`…) partent de `develop` et sont fusionnées par pull request. `main` reçoit les versions.
