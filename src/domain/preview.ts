/**
 * Aperçu 3D des ordres envoyés. Le contrat v1 ne renvoie aucune position : le modèle avance donc
 * d'après les ordres que le robot a acceptés, jamais d'après une mesure. Ces valeurs ne sont pas
 * affichées en chiffres ; elles ne servent qu'à l'animation et restent indicatives.
 * - longueur d'un pas : 6,8 cm, déduite de la mesure du 7 novembre 2026 ;
 * - rotation d'un pas : 15°, hypothèse [À MESURER].
 */
export const PREVIEW = { stepCm: 6.8, turnDegPerStep: 15, limitCm: 80 };

export type Move = 'forward' | 'backward' | 'left' | 'right';

export type Placement = { xCm: number; yCm: number; headingDeg: number };

export const ORIGIN: Placement = { xCm: 0, yCm: 0, headingDeg: 0 };

const clamp = (v: number) => Math.max(-PREVIEW.limitCm, Math.min(PREVIEW.limitCm, v));

/** Position du modèle après un ordre accepté. Le modèle reste dans la vue (borne de 80 cm). */
export function advance(from: Placement, move: Move, steps: number): Placement {
  if (move === 'left' || move === 'right') {
    const sign = move === 'left' ? 1 : -1;
    return { ...from, headingDeg: (from.headingDeg + sign * PREVIEW.turnDegPerStep * steps) % 360 };
  }
  const sign = move === 'forward' ? 1 : -1;
  const d = sign * PREVIEW.stepCm * steps;
  const a = (from.headingDeg * Math.PI) / 180;
  return {
    ...from,
    xCm: clamp(from.xCm + Math.cos(a) * d),
    yCm: clamp(from.yCm + Math.sin(a) * d),
  };
}
