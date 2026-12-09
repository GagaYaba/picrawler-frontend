import { useCallback, useMemo, useState } from 'react';
import { sceneSnapshot, viewLabel, type View } from '../domain/preview';
import { SceneView } from '../scene/SceneView';

const ignoreServos = () => {};

/**
 * Vue 3D du robot. La posture vient de la télémétrie ; les ordres en cours sont rejoués en
 * aperçu, et la légende le dit. Liaison perdue, la règle de sécurité du robot l'assoit : la vue
 * le dit, avec un cadre de focus.
 */
export function ModelPanel(view: View) {
  const [unavailable, setUnavailable] = useState(false);
  const onUnavailable = useCallback(() => setUnavailable(true), []);
  const { telemetry, lost, order, placement, expected } = view;
  const snapshot = useMemo(
    () => sceneSnapshot({ telemetry, lost, order, placement, expected }),
    [telemetry, lost, order, placement, expected],
  );
  return (
    <section className={lost ? 'stage-3d lost' : 'stage-3d'} aria-label="Modèle 3D du PiCrawler">
      {unavailable ? (
        <p className="note stage-msg">Modèle 3D indisponible.</p>
      ) : (
        <SceneView snapshot={snapshot} onUnavailable={onUnavailable} onServos={ignoreServos} />
      )}
      {lost && (
        <p className="lostbanner" role="alert">
          <span aria-hidden="true">▲</span> Liaison perdue : le robot s&apos;est immobilisé assis
        </p>
      )}
      <div className="focusframe" aria-hidden="true" />
      <p className="viewlabel">{viewLabel(view)}</p>
    </section>
  );
}
