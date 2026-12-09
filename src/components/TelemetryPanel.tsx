import type { Posture, Telemetry } from '../api/robotApi';
import { ABSENT, formatMeasure } from '../domain/format';
import { batteryLevel, LEVEL_LABEL, temperatureLevel, type Level } from '../domain/levels';
import { LIMITS } from '../domain/limits';
import { FloatingCard } from './FloatingCard';
import { BatteryIcon, RobotIcon, ThermometerIcon } from './icons';

const Gauge = ({ level }: { level: Level | null }) =>
  level === null ? null : (
    <small className={`level ${level}`}>
      <span aria-hidden="true">{level === 'alert' ? '▲' : '●'}</span> {LEVEL_LABEL[level]}
    </small>
  );

/** Barre fine : proportion du seuil d'alerte provisoire ; absente sans mesure. */
const Bar = ({ ratio }: { ratio: number }) => (
  <span className="bar" aria-hidden="true">
    <i style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }} />
  </span>
);

const POSTURE_TEXT: Record<Posture, string> = {
  standing: 'debout',
  sitting: 'assise',
  moving: 'en mouvement',
};

type Props = { telemetry: Telemetry | null };

/**
 * Télémétrie lue sur le robot. Mesure absente (aucune session, liaison perdue, valeur `null`) :
 * « — ». La barre de température est la part du seuil d'alerte provisoire ; aucune échelle
 * n'existe pour la batterie. Le signal Wi-Fi et les servomoteurs n'ont aucune source dans le
 * contrat v1 : ils ne sont pas affichés.
 */
export function TelemetryPanel({ telemetry }: Props) {
  const battery = telemetry?.batteryVoltage ?? null;
  const cpu = telemetry?.cpuTemperatureCelsius ?? null;
  return (
    <FloatingCard id="tele" title="Télémétrie" className="p-tele">
      <ul className="metrics">
        <li>
          <BatteryIcon />
          <div>
            <span className="name">Batterie :</span> <b>{formatMeasure(battery, 'V')}</b>
            <Gauge level={batteryLevel(battery)} />
          </div>
        </li>
        <li>
          <ThermometerIcon />
          <div>
            <span className="name">Temp. CPU :</span> <b>{formatMeasure(cpu, '°C')}</b>
            <Gauge level={temperatureLevel(cpu)} />
            {cpu !== null && <Bar ratio={cpu / LIMITS.tempMaxC} />}
          </div>
        </li>
        <li>
          <RobotIcon />
          <div>
            <span className="name">Posture :</span>{' '}
            <b>{telemetry ? POSTURE_TEXT[telemetry.posture] : ABSENT}</b>
          </div>
        </li>
      </ul>
    </FloatingCard>
  );
}
