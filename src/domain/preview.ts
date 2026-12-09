import type { Posture, Telemetry } from '../api/robotApi';
import type { Snapshot } from '../scene/robotState';

/**
 * Aperçu 3D des ordres envoyés. Le contrat v1 ne renvoie aucune position : le modèle avance donc
 * d'après les ordres que le robot a acceptés, jamais d'après une mesure. Ces constantes ne servent
 * qu'à l'animation ; elles ne sont affichées ni citées nulle part.
 */
// [À MESURER] longueur d'un pas et angle d'une rotation d'un pas : valeurs d'animation provisoires.
// Un ordre fait faire un seul pas (ou une seule rotation) au modèle.
const STEP_ANIMATION_CM = 7;
const TURN_ANIMATION_DEG = 15;
/** Le modèle reste dans la vue. */
const LIMIT_CM = 80;

export type Move = 'forward' | 'backward' | 'left' | 'right';
export type Placement = { xCm: number; yCm: number; headingDeg: number };
export const ORIGIN: Placement = { xCm: 0, yCm: 0, headingDeg: 0 };

/** Ordre en cours d'envoi, rejoué en animation sur le modèle. */
export type Order = { kind: 'move'; move: Move } | { kind: 'pose'; pose: 'stand' | 'sit' };

/** Posture attendue après un ordre accepté, valable jusqu'à la prochaine télémétrie. */
export type Expected = { posture: 'standing' | 'sitting'; since: unknown };

const clamp = (v: number) => Math.max(-LIMIT_CM, Math.min(LIMIT_CM, v));

/** Position du modèle après un ordre accepté : un pas. */
export function advance(from: Placement, move: Move): Placement {
  if (move === 'left' || move === 'right') {
    const sign = move === 'left' ? 1 : -1;
    return { ...from, headingDeg: (from.headingDeg + sign * TURN_ANIMATION_DEG) % 360 };
  }
  const d = (move === 'forward' ? 1 : -1) * STEP_ANIMATION_CM;
  const a = (from.headingDeg * Math.PI) / 180;
  return {
    ...from,
    xCm: clamp(from.xCm + Math.cos(a) * d),
    yCm: clamp(from.yCm + Math.sin(a) * d),
  };
}

/** Mouvement joué par la scène 3D pendant l'ordre. */
export function motionOf(order: Order): { kind: 'stand' | 'sit' | 'walk' | 'turn'; sign: 1 | -1 } {
  if (order.kind === 'pose') return { kind: order.pose, sign: 1 };
  const m = order.move;
  return {
    kind: m === 'forward' || m === 'backward' ? 'walk' : 'turn',
    sign: m === 'forward' || m === 'left' ? 1 : -1,
  };
}

export type View = {
  telemetry: Telemetry | null;
  lost: boolean;
  order: Order | null;
  placement: Placement;
  expected: Expected | null;
};

const REST: Snapshot = {
  posture: 'sitting',
  motion: null,
  emergencyStopped: false,
  ...ORIGIN,
};

/** État donné à la scène : posture de la télémétrie, ordre en cours, position d'aperçu. */
export function sceneSnapshot(v: View): Snapshot {
  const at = { ...REST, ...v.placement };
  if (v.lost) return at;
  if (v.order) return { ...at, posture: 'moving', motion: motionOf(v.order) };
  const emergencyStopped = v.telemetry?.emergencyStopped ?? false;
  if (v.expected && v.telemetry === v.expected.since) {
    return { ...at, posture: v.expected.posture, emergencyStopped };
  }
  return v.telemetry ? { ...at, posture: v.telemetry.posture, emergencyStopped } : at;
}

const POSTURE_LABEL: Record<Posture, string> = {
  standing: 'debout',
  sitting: 'assis',
  moving: 'en mouvement',
};
const MOVE_TEXT: Record<Move, string> = {
  forward: 'avancer',
  backward: 'reculer',
  left: 'tourner à gauche',
  right: 'tourner à droite',
};

/** Légende de la vue : dit toujours si l'image est une mesure ou un aperçu. */
export function viewLabel(v: View): string {
  if (v.lost) return 'Posture : assis — repli de sécurité';
  if (v.order) {
    const what =
      v.order.kind === 'move'
        ? MOVE_TEXT[v.order.move]
        : v.order.pose === 'stand'
          ? 'se mettre debout'
          : "s'asseoir";
    return `Vue 3D — ordre en cours : ${what} (aperçu)`;
  }
  const { xCm, yCm, headingDeg } = v.placement;
  const moved = xCm !== 0 || yCm !== 0 || headingDeg !== 0;
  const posture = v.telemetry ? POSTURE_LABEL[v.telemetry.posture] : '—';
  return `Vue 3D — posture : ${posture}${moved ? ' — position indicative' : ''}`;
}
