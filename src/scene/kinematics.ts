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
export const GAIT_SPEED = 0.22;
// [À MESURER] vitesse de rotation du modèle vers son cap cible (radians par seconde).
export const GAIT_TURN_SPEED = 0.2;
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

// Marche par paires de pattes en diagonale, d'après des vidéos du robot : un appui fait passer une
// paire (pattes 4 et 2, entourées sur le plan de câblage : servos P6 à P8 et P3 à P5), l'appui
// suivant l'autre paire (pattes 1 et 3, servos P0 à P2 et P9 à P11), et c'est ainsi que le robot
// avance, ou tourne. Dans une paire, les deux pattes passent l'une après l'autre, jamais ensemble.
// Pendant ce temps l'autre paire reste au sol et recule : le corps avance. Chaque patte qui passe
// monte, balance en l'air vers l'avant, puis redescend : trois temps distincts.
// [À MESURER] durée d'un appui, soit le passage des deux pattes d'une paire, en secondes : provisoire.
// [À VÉRIFIER] ordre dans la paire : la patte arrière (4 ou 3) passe avant la patte avant (2 ou 1).
export const GAIT_STEP_S = 1.3;
// [À MESURER] hauteur du pied en l'air, en unités de scène : valeur provisoire, relevée à l'œil.
export const CRAWL_LIFT = 0.28;
/** Parts d'un passage de patte : montée, balancement en l'air, descente. */
const RISE = 0.3;
const SWING = 0.4;

const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};

/**
 * Patte à l'instant `time` (secondes). `label` est le numéro de la patte (1 avant droite, 2 avant
 * gauche, 3 arrière gauche, 4 arrière droite). `yaw` est la position du pied en avant (un passage
 * de patte vaut 1) et `lift` va de 0 (au sol) à 1 (pied le plus haut). Les paires alternent à chaque
 * pas, et chaque pied finit un pas là où le pas suivant le reprend : aucun saut.
 */
export function trotLeg(time: number, label: number): { yaw: number; lift: number } {
  const n = Math.floor(time / GAIT_STEP_S);
  const u = time / GAIT_STEP_S - n;
  const pair = label % 2 === 0 ? 0 : 1;
  if (((n % 2) + 2) % 2 !== pair) return { yaw: 0.5 - smooth(u), lift: 0 };
  // La patte arrière de la paire passe dans la première moitié du pas, la patte avant dans la seconde.
  const v = u * 2 - (label >= 3 ? 0 : 1);
  if (v < 0) return { yaw: -0.5, lift: 0 };
  if (v >= 1) return { yaw: 0.5, lift: 0 };
  if (v < RISE) return { yaw: -0.5, lift: smooth(v / RISE) };
  if (v < RISE + SWING) return { yaw: -0.5 + smooth((v - RISE) / SWING), lift: 1 };
  return { yaw: 0.5, lift: 1 - smooth((v - RISE - SWING) / (1 - RISE - SWING)) };
}
