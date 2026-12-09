import { useRef, useState } from 'react';
import { ApiError, SPEED, type RobotApi, type Telemetry } from '../api/robotApi';
import {
  advance,
  ORIGIN,
  type Expected,
  type Move,
  type Order,
  type Placement,
} from '../domain/preview';

export type Pose = 'sit' | 'stand';
export type Outcome = { ok: boolean; text: string };

const MOVE_LABEL: Record<Move, string> = {
  forward: 'Avancer',
  backward: 'Reculer',
  left: 'Tourner à gauche',
  right: 'Tourner à droite',
};

export { SPEED };

/**
 * Commandes de pose, de marche et de rotation. Une commande à la fois (le robot n'en exécute pas
 * deux) ; aucune n'est rejouée, une marche renvoyée ferait marcher le robot deux fois. L'ordre en
 * cours alimente l'aperçu 3D ; le modèle revient en place si le robot refuse.
 */
export function useDrive(api: RobotApi | null, telemetry: Telemetry | null) {
  const running = useRef(false);
  const [speed, setSpeed] = useState(40);
  const [steps, setSteps] = useState('2');
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [placement, setPlacement] = useState<Placement>(ORIGIN);
  const [expected, setExpected] = useState<Expected | null>(null);

  const report = (text: string) => setOutcome({ ok: false, text });

  /** Vrai si le robot a accepté l'ordre. */
  const run = async (label: string, o: Order, action: (a: RobotApi) => Promise<unknown>) => {
    if (!api) return false;
    running.current = true;
    setPending(true);
    setOutcome(null);
    setOrder(o);
    try {
      await action(api);
      setOutcome({ ok: true, text: `${label} : effectué.` });
      return true;
    } catch (e) {
      report(e instanceof ApiError ? e.message : 'Erreur inattendue. Réessayer.');
      return false;
    } finally {
      running.current = false;
      setPending(false);
      setOrder(null);
    }
  };

  const move = async (m: Move) => {
    if (!api || running.current) return;
    const count = Number(steps);
    if (!(Number.isInteger(count) && count >= 1)) {
      return report("Nombre de pas invalide. Saisir un entier d'au moins 1.");
    }
    const before = placement;
    setPlacement(advance(before, m, count));
    const turning = m === 'left' || m === 'right';
    const ok = await run(MOVE_LABEL[m], { kind: 'move', move: m }, (a) =>
      turning
        ? a.turn(m === 'left' ? 'left' : 'right', count, speed)
        : a.walk(m === 'forward' ? 'forward' : 'backward', count, speed),
    );
    if (ok) setExpected({ posture: 'standing', since: telemetry });
    else setPlacement(before);
  };

  const pose = async (p: Pose) => {
    if (!api || running.current) return;
    const ok = await run(p === 'sit' ? 'Assis' : 'Debout', { kind: 'pose', pose: p }, (a) =>
      p === 'sit' ? a.sit(speed) : a.stand(speed),
    );
    if (ok) setExpected({ posture: p === 'sit' ? 'sitting' : 'standing', since: telemetry });
  };

  return {
    speed,
    setSpeed,
    steps,
    setSteps,
    pending,
    outcome,
    order,
    placement,
    expected,
    move,
    pose,
  };
}
