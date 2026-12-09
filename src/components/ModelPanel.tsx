import { useMemo, useState } from 'react';
import type { Posture, Telemetry } from '../api/robotApi';
import type { Move, Placement } from '../domain/preview';
import type { Motion, Snapshot } from '../scene/robotState';
import { SceneView } from '../scene/SceneView';

/** Pose de repos du modèle tant qu'aucune mesure du robot n'est reçue. */
const REST: Snapshot = {
  posture: 'sitting',
  motion: null,
  emergencyStopped: false,
  xCm: 0,
  yCm: 0,
  headingDeg: 0,
};

const POSTURE_LABEL: Record<Posture, string> = {
  standing: 'debout',
  sitting: 'assis',
  moving: 'en mouvement',
};

const ignoreServos = () => {};

/** Ordre en cours d'envoi, rejoué en animation sur le modèle. */
export type Order = { kind: 'move'; move: Move } | { kind: 'pose'; pose: 'stand' | 'sit' };

/** Posture attendue après un ordre accepté, valable jusqu'à la prochaine télémétrie. */
export type Expected = { posture: 'standing' | 'sitting'; since: Telemetry | null };

const ORDER_LABEL: Record<Move, string> = {
  forward: 'avancer',
  backward: 'reculer',
  left: 'tourner à gauche',
  right: 'tourner à droite',
};

function motionOf(order: Order): Motion {
  if (order.kind === 'pose') return { kind: order.pose, sign: 1 };
  const m = order.move;
  return {
    kind: m === 'forward' || m === 'backward' ? 'walk' : 'turn',
    sign: m === 'forward' || m === 'left' ? 1 : -1,
  };
}

type Props = {
  /** Télémétrie affichée : null sans session ou liaison perdue. */
  telemetry: Telemetry | null;
  lost: boolean;
  /** Ordre en cours : le modèle l'anime (aperçu, jamais une mesure). */
  order: Order | null;
  /** Position du modèle d'après les ordres acceptés ; le contrat v1 ne donne pas de position. */
  placement: Placement;
  expected: Expected | null;
};

/**
 * Vue 3D du robot. La posture vient de la télémétrie. Les ordres de déplacement et de posture
 * sont rejoués sur le modèle pendant leur envoi : c'est un aperçu des ordres, la vue le dit.
 * Liaison perdue, la règle de sécurité du robot l'assoit et la vue le dit, avec un cadre de focus.
 */
export function ModelPanel({ telemetry, lost, order, placement, expected }: Props) {
  const [unavailable, setUnavailable] = useState(false);
  const snapshot = useMemo<Snapshot>(() => {
    const at = { ...REST, ...placement };
    if (lost) return at;
    if (order) {
      return { ...at, posture: 'moving', motion: motionOf(order), emergencyStopped: false };
    }
    const emergencyStopped = telemetry?.emergencyStopped ?? false;
    if (expected && telemetry === expected.since) {
      return { ...at, posture: expected.posture, emergencyStopped };
    }
    return telemetry ? { ...at, posture: telemetry.posture, emergencyStopped } : at;
  }, [telemetry, lost, order, placement, expected]);
  const moved = placement.xCm !== 0 || placement.yCm !== 0 || placement.headingDeg !== 0;
  return (
    <section className={lost ? 'stage-3d lost' : 'stage-3d'} aria-label="Modèle 3D du PiCrawler">
      {unavailable ? (
        <p className="note stage-msg">Modèle 3D indisponible.</p>
      ) : (
        <SceneView
          snapshot={snapshot}
          onUnavailable={() => setUnavailable(true)}
          onServos={ignoreServos}
        />
      )}
      {lost && (
        <p className="lostbanner" role="alert">
          <span aria-hidden="true">▲</span> Liaison perdue : le robot s&apos;est immobilisé assis
        </p>
      )}
      <div className="focusframe" aria-hidden="true" />
      <p className="viewlabel">
        {lost
          ? 'Posture : assis — repli de sécurité'
          : order
            ? `Vue 3D — ordre en cours : ${
                order.kind === 'pose'
                  ? order.pose === 'stand'
                    ? 'se mettre debout'
                    : "s'asseoir"
                  : ORDER_LABEL[order.move]
              } (aperçu)`
            : `Vue 3D — posture : ${telemetry ? POSTURE_LABEL[telemetry.posture] : '—'}${
                moved ? ' — position indicative' : ''
              }`}
      </p>
    </section>
  );
}
