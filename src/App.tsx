import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, createRobotApi } from './api/robotApi';
import { Brand } from './components/Brand';
import { ControlKeys, type Key } from './components/ControlKeys';
import { EmergencyStop } from './components/EmergencyStop';
import { ModelPanel } from './components/ModelPanel';
import { StopContext } from './components/StopContext';
import { TelemetryPanel } from './components/TelemetryPanel';
import { TokenForm } from './components/TokenForm';
import { LIMITS } from './domain/limits';
import { useCommands } from './hooks/useCommands';
import { useRobotLink } from './hooks/useRobotLink';

const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const POSES = ['sit', 'stand'] as const;

type Props = {
  /** Fabrique du client : remplacée par un double dans les tests (aucun appel réseau réel). */
  createApi?: typeof createRobotApi;
};

export function App({ createApi = createRobotApi }: Props) {
  // Le jeton ne vit qu'ici, en mémoire : ni stockage du navigateur, ni URL.
  const [token, setToken] = useState<string | null>(null);
  const api = useMemo(() => (token ? createApi(API_URL, token) : null), [token, createApi]);
  const { link, latencyMs, telemetry, error } = useRobotLink(api);
  const { pending, outcome, run, report } = useCommands(api);
  const [speed, setSpeed] = useState(40);
  const [steps, setSteps] = useState('2');

  // Arrêt d'urgence : verrou local (immédiat, même sans session) ou état relevé sur le robot.
  const [latched, setLatched] = useState(false);
  const [stopMessage, setStopMessage] = useState<string | null>(null);
  const estop = latched || telemetry?.emergencyStopped === true;

  const fail = useCallback((e: unknown) => {
    setStopMessage(e instanceof ApiError ? e.message : 'Erreur inattendue. Réessayer.');
  }, []);

  const engage = useCallback(() => {
    setLatched(true);
    setStopMessage(null);
    api?.emergencyStop().catch(fail);
  }, [api, fail]);

  // Un arrêt enclenché avant l'ouverture de la session est transmis dès qu'elle existe.
  useEffect(() => {
    if (api && latched) api.emergencyStop().catch(fail);
    // Seule une nouvelle session déclenche l'envoi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  const reset = useCallback(async () => {
    setStopMessage(null);
    if (!api) return setLatched(false);
    try {
      await api.resetEmergencyStop();
      setLatched(false);
    } catch (e) {
      fail(e); // le robot reste à l'arrêt : le verrou n'est pas levé
    }
  }, [api, fail]);

  const press = (key: Key) => {
    const count = Number(steps);
    const move = key === 'sit' || key === 'stand' ? null : count;
    if (move !== null && !(Number.isInteger(move) && move >= 1)) {
      return report("Nombre de pas invalide. Saisir un entier d'au moins 1.");
    }
    const labels: Record<Key, string> = {
      sit: 'Assis',
      stand: 'Debout',
      forward: 'Avancer',
      backward: 'Reculer',
      left: 'Tourner à gauche',
      right: 'Tourner à droite',
    };
    void run(labels[key], (a) => {
      switch (key) {
        case 'sit':
          return a.sit(speed);
        case 'stand':
          return a.stand(speed);
        case 'forward':
          return a.walk('forward', count, speed);
        case 'backward':
          return a.walk('backward', count, speed);
        case 'left':
          return a.turn('left', count, speed);
        case 'right':
          return a.turn('right', count, speed);
      }
    });
  };

  const gate = !api
    ? 'Ouvrir une session pour commander'
    : estop
      ? "Arrêt d'urgence actif"
      : !link
        ? 'Liaison perdue'
        : undefined;
  const connected = api !== null && link && telemetry?.connected === true;
  const problem = stopMessage ?? error?.message ?? null;

  return (
    <StopContext.Provider value={{ active: estop, engage, reset: () => void reset() }}>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <a className="skip" href="#estop" style={{ left: 220 }}>
        Aller à l&apos;arrêt d&apos;urgence
      </a>
      <header className="top pad">
        <Brand />
      </header>
      <main id="main" className="pad" tabIndex={-1}>
        <section className="plate" aria-labelledby="session-h">
          <h2 id="session-h" className="tele-h">
            Session
          </h2>
          <TokenForm connected={api !== null} onSubmit={setToken} onClear={() => setToken(null)} />
        </section>
        <ModelPanel telemetry={telemetry}>
          <ControlKeys
            poses={POSES}
            disabled={gate !== undefined}
            gate={gate}
            speed={speed}
            min={LIMITS.speedMin}
            max={LIMITS.speedMax}
            onPress={press}
            onSpeed={setSpeed}
          />
        </ModelPanel>
        <section className="plate" aria-labelledby="steps-h">
          <h2 id="steps-h" className="tele-h">
            Marche et rotation
          </h2>
          <label htmlFor="steps">Nombre de pas</label>{' '}
          <input
            id="steps"
            type="number"
            min={1}
            step={1}
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
          />
          <div className="cmd-out" role="status">
            {pending ? 'Commande en cours…' : outcome?.ok ? outcome.text : ''}
          </div>
          <div className="cmd-out err" role="alert">
            {outcome && !outcome.ok ? outcome.text : (problem ?? '')}
          </div>
        </section>
        <TelemetryPanel telemetry={api ? telemetry : null} latencyMs={latencyMs} />
      </main>
      <footer className="safety pad" aria-label="Sécurité">
        <div className="in">
          <EmergencyStop active={estop} onEngage={engage} onReset={() => void reset()} />
          <div className="sstate" role="status">
            {estop ? (
              <>
                <b>Arrêt actif.</b> Appuyer sur « Réarmer » pour reprendre.
              </>
            ) : (
              <>
                <b>
                  {connected
                    ? 'Robot connecté.'
                    : api && !link
                      ? 'Liaison perdue.'
                      : api && !telemetry
                        ? 'Connexion au robot…'
                        : 'Robot non connecté.'}
                </b>
                <small>Échap déclenche l&apos;arrêt d&apos;urgence.</small>
              </>
            )}
          </div>
        </div>
      </footer>
    </StopContext.Provider>
  );
}
