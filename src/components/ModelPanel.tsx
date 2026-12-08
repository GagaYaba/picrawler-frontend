import { useMemo, useState } from 'react';
import type { Posture, Telemetry } from '../api/robotApi';
import type { Snapshot } from '../scene/robotState';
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

type Props = {
  /** Télémétrie affichée : null sans session ou liaison perdue. */
  telemetry: Telemetry | null;
  lost: boolean;
};

/**
 * Vue 3D du robot sur une grille de sol. La posture vient de la télémétrie ; liaison perdue,
 * la règle de sécurité du robot l'assoit et la vue le dit, avec un cadre de focus.
 */
export function ModelPanel({ telemetry, lost }: Props) {
  const [unavailable, setUnavailable] = useState(false);
  const snapshot = useMemo<Snapshot>(() => {
    if (lost) return { ...REST, posture: 'sitting' };
    return telemetry
      ? { ...REST, posture: telemetry.posture, emergencyStopped: telemetry.emergencyStopped }
      : REST;
  }, [telemetry, lost]);
  return (
    <section className={lost ? 'stage-3d lost' : 'stage-3d'} aria-label="Modèle 3D du PiCrawler">
      <div className="floor" aria-hidden="true" />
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
          : `Vue 3D — posture : ${telemetry ? POSTURE_LABEL[telemetry.posture] : '—'}`}
      </p>
    </section>
  );
}
