# picrawler-frontend

Application web de supervision, de réparation et de gestion du robot compagnon PeeWee (SunFounder PiCrawler). React, TypeScript, Vite. Objectif d'accessibilité : RGAA 4.1.2 (niveau AA).

État : coquille. Elle contient le logo, la charte (`src/styles/tokens.css`), le modèle 3D du robot (`public/models/picrawler_rig.glb`), le client de l'API du backend et l'arrêt d'urgence local. Les écrans de l'application restent à réaliser. Aucune valeur simulée n'est affichée : le robot est « non connecté » tant que le backend ne fournit pas de mesure.

L'historique de l'ancien scénario (simulation, robot à distance, plan de montage) est conservé sous le tag `archive-telepresence`.

## Installation et lancement

```bash
npm ci
cp .env.template .env   # adapter VITE_API_URL
npm run dev
```

Les polices (Oswald, Newsreader) sont hébergées localement via les paquets `@fontsource` : aucune requête vers un service externe.

## Vérifications

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## Accessibilité

- Aucun raccourci clavier à caractère seul. Échap enclenche l'arrêt d'urgence, il ne le réarme jamais.
- Liens d'évitement vers le contenu et vers l'arrêt d'urgence.
- ESLint avec `jsx-a11y` pour détecter les défauts de base ; ne remplace pas un audit RGAA `[À RÉALISER]`.
