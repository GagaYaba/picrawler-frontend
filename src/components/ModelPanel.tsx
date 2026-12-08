import { useMemo, useState } from 'react';
import type { Telemetry } from '../api/robotApi';
import type { Snapshot } from '../scene/robotState';
import { SceneView } from '../scene/SceneView';
import { VideoFrame } from './VideoFrame';

/** Pose de repos du modèle tant qu'aucune mesure du robot n'est reçue. */
const REST: Snapshot = {
  posture: 'sitting',
  motion: null,
  emergencyStopped: false,
  xCm: 0,
  yCm: 0,
  headingDeg: 0,
};

const ignoreServos = () => {};

type Props = {
  telemetry: Telemetry | null;
  /** Commandes posées sur la vue. */
  children?: React.ReactNode;
};

/** Modèle 3D : posture et arrêt d'urgence viennent de la télémétrie, sans mouvement inventé. */
export function ModelPanel({ telemetry, children }: Props) {
  const [unavailable, setUnavailable] = useState(false);
  const snapshot = useMemo<Snapshot>(
    () =>
      telemetry
        ? { ...REST, posture: telemetry.posture, emergencyStopped: telemetry.emergencyStopped }
        : REST,
    [telemetry],
  );
  return (
    <section aria-label="Modèle 3D du PiCrawler">
      <VideoFrame className="stage">
        {unavailable ? (
          <p className="note stage-msg">Modèle 3D indisponible.</p>
        ) : (
          <SceneView
            snapshot={snapshot}
            onUnavailable={() => setUnavailable(true)}
            onServos={ignoreServos}
          />
        )}
        {children}
      </VideoFrame>
    </section>
  );
}
