import type { Telemetry } from '../api/robotApi';
import { ABSENT, formatMeasure } from '../domain/format';
import { batteryLevel, LEVEL_LABEL, temperatureLevel, type Level } from '../domain/levels';
import { LIMITS } from '../domain/limits';
import { BatteryIcon, SignalIcon, ThermometerIcon } from './icons';

const Gauge = ({ level }: { level: Level | null }) =>
  level === null ? null : (
    <small className={`level ${level}`}>
      <span aria-hidden="true">{level === 'alert' ? '▲' : '●'}</span> {LEVEL_LABEL[level]}
    </small>
  );

/** Barre fine : proportion du seuil d'alerte provisoire ; vide quand il n'y a pas de mesure. */
const Bar = ({ ratio }: { ratio: number | null }) => (
  <span className="bar" aria-hidden="true">
    {ratio !== null && (
      <i style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }} />
    )}
  </span>
);

type Props = { telemetry: Telemetry | null };

/**
 * Télémétrie lue sur le robot. Mesure absente (aucune session, liaison perdue, valeur `null`) :
 * « — ». Le signal Wi-Fi n'a aucune source dans le contrat v1 : « non mesuré ». La barre de
 * température est la part du seuil d'alerte provisoire ; aucune échelle n'existe pour la batterie.
 */
export function TelemetryPanel({ telemetry }: Props) {
  const battery = telemetry?.batteryVoltage ?? null;
  const cpu = telemetry?.cpuTemperatureCelsius ?? null;
  return (
    <section className="card p-tele" aria-labelledby="tele-h">
      <h2 id="tele-h" className="card-h">
        Télémétrie
      </h2>
      <ul className="metrics">
        <li>
          <BatteryIcon />
          <div>
            <span className="name">Batterie :</span> <b>{formatMeasure(battery, 'V')}</b>
            <Gauge level={batteryLevel(battery)} />
            <Bar ratio={null} />
          </div>
        </li>
        <li>
          <ThermometerIcon />
          <div>
            <span className="name">Temp. CPU :</span> <b>{formatMeasure(cpu, '°C')}</b>
            <Gauge level={temperatureLevel(cpu)} />
            <Bar ratio={cpu === null ? null : cpu / LIMITS.tempMaxC} />
          </div>
        </li>
        <li>
          <SignalIcon />
          <div>
            <span className="name">Signal :</span> <b>{ABSENT}</b>
            <small className="level">non mesuré</small>
            <Bar ratio={null} />
          </div>
        </li>
      </ul>
    </section>
  );
}
