import { useEffect, useState } from 'react';
import { ApiError, type Telemetry, type RobotApi } from '../api/robotApi';
import { LIMITS } from '../domain/limits';

export const HEARTBEAT_PERIOD_MS = 500;
const TELEMETRY_PERIOD_MS = 1000;

export type RobotLink = {
  /** Pulsation reçue dans le délai : sinon le backend assoit le robot de lui-même. */
  link: boolean;
  /** Durée du dernier aller-retour de la pulsation. */
  latencyMs: number | null;
  telemetry: Telemetry | null;
  /** Dernier échec de la pulsation ou de la télémétrie (message en français), sinon null. */
  error: ApiError | null;
};

type State = Omit<RobotLink, 'error'> & { beatError: ApiError | null; pollError: ApiError | null };
const INITIAL: State = {
  link: true,
  latencyMs: null,
  telemetry: null,
  beatError: null,
  pollError: null,
};

/** Pulsation toutes les 0,5 s et télémétrie toutes les secondes, tant qu'une session est ouverte. */
export function useRobotLink(api: RobotApi | null): RobotLink {
  const [state, setState] = useState<State>(INITIAL);

  useEffect(() => {
    if (!api) return;
    let lastOk = performance.now();
    let alive = true;
    const beat = async () => {
      const t0 = performance.now();
      try {
        await api.heartbeat();
        lastOk = performance.now();
        if (alive)
          setState((s) => ({
            ...s,
            link: true,
            latencyMs: Math.round(lastOk - t0),
            beatError: null,
          }));
      } catch (e) {
        const error = e instanceof ApiError ? e : null;
        if (alive) setState((s) => ({ ...s, beatError: error }));
        const lost = performance.now() - lastOk > LIMITS.heartbeatS * 1000;
        if (alive && (lost || (e instanceof ApiError && e.kind === 'auth'))) {
          setState((s) => ({ ...s, link: false, latencyMs: null }));
        }
      }
    };
    const poll = async () => {
      try {
        const telemetry = await api.telemetry();
        if (alive) setState((s) => ({ ...s, telemetry, pollError: null }));
      } catch (e) {
        // La pulsation signale la perte de liaison ; l'erreur est seulement rapportée.
        if (alive) setState((s) => ({ ...s, pollError: e instanceof ApiError ? e : null }));
      }
    };
    void beat();
    void poll();
    const a = setInterval(() => void beat(), HEARTBEAT_PERIOD_MS);
    const b = setInterval(() => void poll(), TELEMETRY_PERIOD_MS);
    return () => {
      alive = false;
      setState(INITIAL);
      clearInterval(a);
      clearInterval(b);
    };
  }, [api]);

  if (!api) return { link: true, latencyMs: null, telemetry: null, error: null };
  return {
    link: state.link,
    latencyMs: state.latencyMs,
    telemetry: state.telemetry,
    error: state.beatError ?? state.pollError,
  };
}
