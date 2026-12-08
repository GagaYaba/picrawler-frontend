import type { Telemetry } from '../api/robotApi';
import { ABSENT, formatMeasure } from '../domain/format';
import { batteryLevel, LEVEL_LABEL, temperatureLevel, type Level } from '../domain/levels';

const Gauge = ({ level }: { level: Level | null }) =>
  level === null ? null : (
    <span className={`level ${level}`}>
      <span aria-hidden="true">{level === 'alert' ? '▲' : '●'}</span> {LEVEL_LABEL[level]}
    </span>
  );

type Props = { telemetry: Telemetry | null };

/**
 * Télémétrie lue sur le robot. Mesure absente (aucune session, liaison perdue, valeur `null`) :
 * « — ». Le signal Wi-Fi n'a aucune source dans le contrat v1 : « non mesuré ».
 */
export function TelemetryPanel({ telemetry }: Props) {
  const battery = telemetry?.batteryVoltage ?? null;
  const cpu = telemetry?.cpuTemperatureCelsius ?? null;
  return (
    <section className="panel p-tele" aria-labelledby="tele-h">
      <h2 id="tele-h" className="tele-h">
        Télémétrie
      </h2>
      <dl className="metrics">
        <div>
          <dt>Batterie</dt>
          <dd>
            <b>{formatMeasure(battery, 'V')}</b>
            <Gauge level={batteryLevel(battery)} />
          </dd>
        </div>
        <div>
          <dt>Température du processeur</dt>
          <dd>
            <b>{formatMeasure(cpu, '°C')}</b>
            <Gauge level={temperatureLevel(cpu)} />
          </dd>
        </div>
        <div>
          <dt>Signal Wi-Fi</dt>
          <dd>
            <b>{ABSENT}</b>
            <span className="level">non mesuré</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
