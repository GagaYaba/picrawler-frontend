import type { Posture, Telemetry } from '../api/robotApi';
import { ABSENT, formatMeasure } from '../domain/format';

const POSTURE: Record<Posture, string> = {
  sitting: 'Assis',
  standing: 'Debout',
  moving: 'En mouvement',
};

type Props = { telemetry: Telemetry | null; latencyMs: number | null };

/** État lu sur le robot. Sans mesure (aucune session, valeur `null`), « — » : jamais de valeur de remplacement. */
export function TelemetryPanel({ telemetry, latencyMs }: Props) {
  const t = telemetry;
  return (
    <section className="plate" aria-labelledby="tele-h">
      <h2 id="tele-h" className="tele-h">
        État du robot
      </h2>
      <dl className="fleetcard">
        <dt>Liaison</dt>
        <dd>
          {t ? (t.connected ? 'Active' : 'Inactive') : ABSENT}
          {t && t.connected && latencyMs !== null ? ` (${latencyMs} ms)` : ''}
        </dd>
        <dt>Posture</dt>
        <dd>{t ? POSTURE[t.posture] : ABSENT}</dd>
        <dt>Arrêt d&apos;urgence</dt>
        <dd>{t ? (t.emergencyStopped ? 'Enclenché' : 'Relâché') : ABSENT}</dd>
        <dt>Batterie</dt>
        <dd>{formatMeasure(t?.batteryVoltage, 'V')}</dd>
        <dt>Température du processeur</dt>
        <dd>{formatMeasure(t?.cpuTemperatureCelsius, '°C')}</dd>
      </dl>
    </section>
  );
}
