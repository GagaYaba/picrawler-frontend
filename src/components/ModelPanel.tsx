import { useState } from 'react';
import { SceneView } from '../scene/SceneView';
import type { Snapshot } from '../scene/robotState';

/** Pose de repos du modèle : aucune mesure du robot n'est encore reçue. */
const REST: Snapshot = {
  posture: 'sitting',
  motion: null,
  emergencyStopped: false,
  xCm: 0,
  yCm: 0,
  headingDeg: 0,
};

const ignoreServos = () => {};

/** Coquille : affiche le modèle 3D seul. Les données du robot viendront de son API. */
export function ModelPanel() {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <section className="stage" aria-label="Modèle 3D du PiCrawler">
      {unavailable ? (
        <p className="note stage-msg">Modèle 3D indisponible.</p>
      ) : (
        <SceneView
          snapshot={REST}
          onUnavailable={() => setUnavailable(true)}
          onServos={ignoreServos}
        />
      )}
    </section>
  );
}
