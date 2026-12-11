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
export const GAIT_SPEED = 0.08;
// [À MESURER] vitesse de rotation du modèle vers son cap cible (radians par seconde).
export const GAIT_TURN_SPEED = 0.08;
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

// Marche en reptation, lue image par image sur des vidéos du robot. Un pas se décompose ainsi :
// les deux pattes de droite passent l'une après l'autre, le corps avance, les deux pattes de
// gauche passent à leur tour, le corps avance de nouveau. Chaque patte monte, balance en l'air vers
// l'avant, puis redescend : trois temps distincts, sans chevauchement.
// [À MESURER] durée du passage d'une patte, et d'un mouvement du corps, en secondes : provisoires.
export const CRAWL_LEG_S = 0.6;
export const CRAWL_SHIFT_S = 0.5;
/** Durée d'un cycle : quatre pattes et deux mouvements du corps. */
export const CRAWL_CYCLE_S = 4 * CRAWL_LEG_S + 2 * CRAWL_SHIFT_S;
// [À MESURER] hauteur du pied en l'air, en unités de scène : valeur provisoire, relevée à l'œil.
export const CRAWL_LIFT = 0.28;
// [À VÉRIFIER] ordre des pattes (1 avant droite, 2 avant gauche, 3 arrière gauche, 4 arrière droite).
export const CRAWL_ORDER = [4, 1, 3, 2];
/** Parts d'un passage de patte : montée, balancement en l'air, descente. */
const RISE = 0.3;
const SWING = 0.4;

const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};

/**
 * Patte en reptation à l'instant `time` (secondes ; le cycle se répète). `slot` est le rang de la
 * patte dans l'ordre. `yaw` est la position du pied en avant (unités de balancement : un passage de
 * patte vaut 1) et `lift` va de 0 (au sol) à 1 (pied le plus haut). Les deux mouvements du corps
 * ramènent chaque pied en arrière d'une demi-amplitude, donc le cycle se referme sans saut.
 */
export function crawlLeg(time: number, slot: number): { yaw: number; lift: number } {
  const t = ((time % CRAWL_CYCLE_S) + CRAWL_CYCLE_S) % CRAWL_CYCLE_S;
  const shift1 = 2 * CRAWL_LEG_S;
  const shift2 = 4 * CRAWL_LEG_S + CRAWL_SHIFT_S;
  const late = slot >= 2;
  const start = late ? shift1 + CRAWL_SHIFT_S + (slot - 2) * CRAWL_LEG_S : slot * CRAWL_LEG_S;
  // Position du pied avant et après son passage.
  const from = late ? -1 : -0.5;
  const to = late ? 0 : 0.5;
  const back = (v: number, u: number, goal: number) => v + (goal - v) * smooth(u);

  if (t >= shift2) return { yaw: back(0, (t - shift2) / CRAWL_SHIFT_S, -0.5), lift: 0 };
  if (t >= start && t < start + CRAWL_LEG_S) {
    const u = (t - start) / CRAWL_LEG_S;
    if (u < RISE) return { yaw: from, lift: smooth(u / RISE) };
    if (u < RISE + SWING) return { yaw: from + (to - from) * smooth((u - RISE) / SWING), lift: 1 };
    return { yaw: to, lift: 1 - smooth((u - RISE - SWING) / (1 - RISE - SWING)) };
  }
  if (t >= shift1 && t < shift1 + CRAWL_SHIFT_S) {
    const u = (t - shift1) / CRAWL_SHIFT_S;
    // Avant son passage une patte de gauche recule d'une demi-amplitude ; une patte de droite aussi.
    return { yaw: late ? back(-0.5, u, -1) : back(0.5, u, 0), lift: 0 };
  }
  if (late) return { yaw: t < shift1 ? -0.5 : t < start ? -1 : 0, lift: 0 };
  return { yaw: t < start ? -0.5 : t < shift1 ? 0.5 : 0, lift: 0 };
}
