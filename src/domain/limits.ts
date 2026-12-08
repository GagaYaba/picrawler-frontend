/**
 * Seuils d'alerte provisoires, confirmés par la candidate le 16 novembre 2026 [À CONFIRMER].
 * Ils servent aux niveaux « Normal » et « Alerte » de l'interface : sans seuil, pas de niveau.
 * `speedMin` et `speedMax` viennent du contrat de l'API (vitesse de 20 à 70).
 */
export const LIMITS = {
  batteryMinV: 7.2,
  tempMaxC: 65,
  obstacleMinCm: 20,
  heartbeatS: 2,
  speedMin: 20,
  speedMax: 70,
};
