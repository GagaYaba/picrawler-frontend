/** État du robot affiché par la scène 3D : posture, mouvement en cours et pose. */
export type Posture = 'sitting' | 'standing' | 'moving';

/** Mouvement en cours : sens +1 (avant, gauche) ou -1 (arrière, droite). */
export type Motion = { kind: 'stand' | 'sit' | 'wave' | 'walk' | 'turn'; sign: 1 | -1 };

export type Snapshot = {
  posture: Posture;
  motion: Motion | null;
  emergencyStopped: boolean;
  /** Position en centimètres ; cap en degrés, 0 le long de x, positif vers la gauche. */
  xCm: number;
  yCm: number;
  headingDeg: number;
};
