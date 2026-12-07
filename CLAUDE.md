# picrawler-frontend

Application de surveillance et de réparation de PeeWee (React 19, TypeScript, Vite, three.js). Interface en français.

Vérifier avant de finir (coller les lignes de résumé) :
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build

Règles :

- Aucune valeur simulée : une mesure absente s'affiche « — ».
- Logo, charte (`styles/tokens.css`) et modèle 3D sont conservés ; ne pas les redessiner.
- RGAA 4.1.2 niveau AA ; aucun raccourci à caractère seul ; Échap enclenche l'arrêt d'urgence et ne le réarme jamais ; arrêt d'urgence atteignable partout.
- Actions de réparation (redémarrage, mise à jour) : confirmation explicite.
- Aucune ressource tierce chargée sans action de l'utilisatrice ; jeton en mémoire seulement.
- Branches depuis `develop`, commits Conventional Commits en anglais.
- Aucune attribution à un assistant IA dans les commits, les descriptions et les commentaires de PR : pas de Co-Authored-By, Claude-Session, « Requested by » ni « Generated with Claude Code ». Le sujet IA du produit (module IA, assistant embarqué) n'est pas concerné.
