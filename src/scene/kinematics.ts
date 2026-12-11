/** Une unité de la scène 3D correspond à 25 cm (le robot mesure environ 22 cm). */
export const CM_PER_UNIT = 25;

/** Position du robot dans la scène : x vers l'avant à cap 0, y du plan vers -z, cap positif vers la gauche. */
export function toWorld(xCm: number, yCm: number, headingDeg: number) {
  return { x: xCm / CM_PER_UNIT, z: -yCm / CM_PER_UNIT, rotY: (headingDeg * Math.PI) / 180 };
}

/**
 * Cinématique inverse d'une patte à deux segments L1 (fémur) et L2 (tibia) dans son plan.
 * `r` est la distance horizontale, `h` la hauteur du pied sous la hanche (négative vers le bas).
 * Renvoie les angles du fémur et du tibia, la cible étant ramenée à la portée maximale.
 */
export function legIk(r: number, h: number, l1: number, l2: number): [number, number] {
  const d = Math.min(Math.hypot(r, h), l1 + l2 - 0.001);
  const a = Math.atan2(h, r) + Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const b = -(Math.PI - Math.acos((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)));
  return [a, b];
}

/** Position du pied obtenue avec les angles de `legIk` (contrôle de la cinématique). */
export function footPosition(a: number, b: number, l1: number, l2: number): [number, number] {
  return [l1 * Math.cos(a) + l2 * Math.cos(a + b), l1 * Math.sin(a) + l2 * Math.sin(a + b)];
}

// Constantes d'animation : elles règlent le rendu, ce ne sont pas des mesures et rien ne les affiche.
// [À MESURER] vitesse de déplacement du modèle vers sa position cible (unités de scène par seconde).
export const GAIT_SPEED = 0.35;
// [À MESURER] vitesse de rotation du modèle vers son cap cible (radians par seconde).
export const GAIT_TURN_SPEED = 0.8;
/** Écarts sous lesquels le modèle a rattrapé sa cible (unités de scène, radians). */
export const SETTLED_DISTANCE = 0.005;
export const SETTLED_ANGLE = 0.01;

/** Le modèle a-t-il rattrapé sa position et son cap cibles ? */
export function isSettled(distance: number, angle: number): boolean {
  return distance < SETTLED_DISTANCE && Math.abs(angle) < SETTLED_ANGLE;
}

/** Pas de rattrapage à vitesse constante, sans jamais dépasser l'écart restant. */
export function approachStep(gap: number, dt: number, speed: number): number {
  return Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
}

/**
 * Cycle de marche : joué tant qu'un ordre de marche ou de rotation est en cours, puis tant que le
 * modèle n'a pas rattrapé sa cible. Garde le dernier geste pour que le cycle continue sans à-coup
 * entre deux ordres, et l'oublie quand le modèle s'est arrêté.
 */
export function gaitOf<M extends { kind: string }>(
  motion: M | null,
  settled: boolean,
  last: M | null,
): { gait: M | null; last: M | null } {
  if (motion && (motion.kind === 'walk' || motion.kind === 'turn')) {
    return { gait: motion, last: motion };
  }
  if (motion || settled) return { gait: null, last: null };
  return { gait: last, last };
}

// Marche en reptation, d'après des images fixes de la vidéo du robot : une seule patte décolle à la
// fois, son balancement est rapide, puis le modèle marque une pause avant la patte suivante.
// [À MESURER] durée d'un cycle complet (quatre pattes), en secondes : valeur provisoire.
export const CRAWL_CYCLE_S = 3;
// [À MESURER] hauteur du pied en l'air, en unités de scène : valeur provisoire, relevée à l'œil.
export const CRAWL_LIFT = 0.28;
// [À VÉRIFIER] ordre des pattes (1 avant droite, 2 avant gauche, 3 arrière gauche, 4 arrière droite).
export const CRAWL_ORDER = [4, 1, 3, 2];
/** Part de son créneau pendant laquelle la patte est en l'air. */
const SWING_SHARE = 0.6;

/**
 * Patte en reptation : `cycle` de 0 à 1, `slot` rang de la patte dans l'ordre. `yaw` va de -1
 * (pied en arrière) à 1 (pied en avant), `lift` de 0 (au sol) à 1 (pied le plus haut). La patte
 * balance vers l'avant pendant son créneau, puis recule lentement pendant les trois autres.
 */
export function crawlLeg(cycle: number, slot: number): { yaw: number; lift: number } {
  const pos = ((((cycle - slot / 4) % 1) + 1) % 1) * 4;
  if (pos < 1) {
    const u = Math.min(1, pos / SWING_SHARE);
    return { yaw: -1 + 2 * u * u * (3 - 2 * u), lift: Math.sin(Math.PI * u) };
  }
  return { yaw: 1 - (2 * (pos - 1)) / 3, lift: 0 };
}
