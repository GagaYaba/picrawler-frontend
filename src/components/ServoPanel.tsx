import { ABSENT } from '../domain/format';
import { FloatingCard } from './FloatingCard';

const LEGS = ['Patte Av.G', 'Patte Av.D', 'Patte Ar.G', 'Patte Ar.D'];

/**
 * Servomoteurs : aucune source dans le contrat v1, donc « — » et « non mesuré ». Aucun état
 * « OK » n'est affiché. Le bouton de calibration est présent mais désactivé.
 */
export function ServoPanel() {
  return (
    <FloatingCard id="servo" title="Servomoteurs (4 pattes)" className="p-servo">
      <ul className="legs">
        {LEGS.map((l) => (
          <li key={l}>
            <span className="name">{l} :</span>
            <span>
              <b>{ABSENT}</b> <small>non mesuré</small>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn wide" disabled aria-describedby="calib-n">
        Calibration &amp; Diagnostics
      </button>
      <p id="calib-n" className="note">
        Non disponible dans l&apos;API v1.
      </p>
    </FloatingCard>
  );
}
