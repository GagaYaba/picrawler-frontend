import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, createRobotApi } from './api/robotApi';
import { Brand } from './components/Brand';
import { CameraPanel } from './components/CameraPanel';
import { EmergencyStop } from './components/EmergencyStop';
import { ModelPanel } from './components/ModelPanel';
import { MovementPanel, type Move, type Pose } from './components/MovementPanel';
import {
  NetworkDrawer,
  type DrawerSection,
  type LinkKind,
  type TestResult,
} from './components/NetworkDrawer';
import { ReleaseConfirm } from './components/ReleaseConfirm';
import { ServoPanel } from './components/ServoPanel';
import { TelemetryPanel } from './components/TelemetryPanel';
import { TokenForm } from './components/TokenForm';
import { cameraUrl, loadConnection, saveConnection, type Connection } from './domain/connection';
import { ABSENT, formatMeasure } from './domain/format';
import { useCommands } from './hooks/useCommands';
import { useRobotLink } from './hooks/useRobotLink';

const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

const LINK_PILL: Record<LinkKind | 'inactive', [string, string]> = {
  none: ['○', 'Non connecté'],
  connecting: ['◐', 'Connexion…'],
  ok: ['●', 'Connecté'],
  inactive: ['○', 'Liaison inactive'],
  lost: ['▲', 'Liaison perdue'],
};

const MOVE_LABEL: Record<Move, string> = {
  forward: 'Avancer',
  backward: 'Reculer',
  left: 'Tourner à gauche',
  right: 'Tourner à droite',
};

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

  const [connection, setConnection] = useState<Connection>(loadConnection);
  const updateConnection = (c: Connection) => {
    setConnection(c);
    saveConnection(c);
  };

  // Liaison : jamais de valeur périmée affichée quand elle est perdue.
  const lost = api !== null && !link;
  const shown = api && link ? telemetry : null;
  const linkKind: LinkKind = !api ? 'none' : lost ? 'lost' : telemetry ? 'ok' : 'connecting';
  const pill =
    LINK_PILL[linkKind === 'ok' && telemetry?.connected === false ? 'inactive' : linkKind];

  // Arrêt d'urgence : verrou local (immédiat, même sans session) ou état relevé sur le robot.
  const [latched, setLatched] = useState(false);
  const [stopMessage, setStopMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const estop = latched || shown?.emergencyStopped === true;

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

  const release = useCallback(async () => {
    setStopMessage(null);
    if (api) {
      try {
        await api.resetEmergencyStop();
      } catch (e) {
        return fail(e); // le robot reste à l'arrêt : le verrou n'est pas levé
      }
    }
    setLatched(false);
    setConfirming(false);
  }, [api, fail]);

  const move = (m: Move) => {
    const count = Number(steps);
    if (!(Number.isInteger(count) && count >= 1)) {
      return report("Nombre de pas invalide. Saisir un entier d'au moins 1.");
    }
    void run(MOVE_LABEL[m], (a) => {
      switch (m) {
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
  const pose = (p: Pose) =>
    void run(p === 'sit' ? 'Assis' : 'Debout', (a) =>
      p === 'sit' ? a.sit(speed) : a.stand(speed),
    );

  // Assistant réseau et SSH.
  const [drawer, setDrawer] = useState<DrawerSection | null>(null);
  const [test, setTest] = useState<TestResult>(null);
  const [wasLost, setWasLost] = useState(false);
  // La perte de liaison ouvre l'assistant, sans déplacer le focus.
  if (lost !== wasLost) {
    setWasLost(lost);
    if (lost) setDrawer((d) => d ?? 'ssh');
  }
  const testConnection = api
    ? async () => {
        setTest(null);
        try {
          await api.telemetry();
          setTest({ ok: true, text: 'Le robot répond (GET /v1/telemetry).' });
        } catch (e) {
          setTest({
            ok: false,
            text: e instanceof ApiError ? e.message : 'Erreur inattendue. Réessayer.',
          });
        }
      }
    : null;

  const gate = !api
    ? 'Ouvrir une session pour commander.'
    : estop
      ? "Arrêt d'urgence enclenché : commandes fermées."
      : lost
        ? 'Liaison perdue : commandes fermées.'
        : undefined;
  const problem = stopMessage ?? error?.message ?? null;
  const connected = api !== null && link && telemetry?.connected === true;

  return (
    <>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <a className="skip" href="#estop" style={{ left: 220 }}>
        Aller à l&apos;arrêt d&apos;urgence
      </a>
      <header className="top pad" role="banner">
        <Brand />
        <dl className="status" aria-label="État de la liaison">
          <div>
            <dt>Liaison</dt>
            <dd className={`pill ${linkKind}`}>
              <span aria-hidden="true">{pill[0]}</span> {pill[1]}
            </dd>
          </div>
          <div>
            <dt>Pulsation</dt>
            <dd>{api && link && latencyMs !== null ? `OK (${latencyMs} ms)` : ABSENT}</dd>
          </div>
          <div>
            <dt>Batterie</dt>
            <dd>{formatMeasure(shown?.batteryVoltage, 'V')}</dd>
          </div>
          <div>
            <dt>CPU</dt>
            <dd>{formatMeasure(shown?.cpuTemperatureCelsius, '°C')}</dd>
          </div>
        </dl>
        <div className="actions">
          <button
            type="button"
            className="btn"
            aria-expanded={drawer === 'ssh'}
            onClick={() => setDrawer((d) => (d ? null : 'ssh'))}
          >
            Aide SSH
          </button>
          <button type="button" className="btn" onClick={() => setDrawer('maintenance')}>
            Maintenance
          </button>
          <EmergencyStop
            active={estop}
            onEngage={engage}
            onRequestRelease={() => setConfirming(true)}
          />
        </div>
      </header>
      {estop && confirming && (
        <ReleaseConfirm
          error={stopMessage}
          onConfirm={() => void release()}
          onCancel={() => setConfirming(false)}
        />
      )}
      <div className="sessionbar pad">
        <TokenForm connected={api !== null} onSubmit={setToken} onClear={() => setToken(null)} />
        <div className="cmd-out" role="status">
          {pending ? 'Commande en cours…' : outcome?.ok ? outcome.text : ''}
        </div>
        <div className="cmd-out err" role="alert">
          {outcome && !outcome.ok ? `▲ ${outcome.text}` : problem ? `▲ ${problem}` : ''}
        </div>
        <div className="sr" role="status">
          {connected ? 'Robot connecté.' : ''}
        </div>
      </div>
      <div className={drawer ? 'layout open' : 'layout'}>
        <main id="main" tabIndex={-1} className="studio">
          <ModelPanel telemetry={shown} lost={lost} />
          <TelemetryPanel telemetry={shown} />
          <MovementPanel
            disabled={gate !== undefined}
            gate={gate}
            speed={speed}
            steps={steps}
            onSpeed={setSpeed}
            onSteps={setSteps}
            onMove={move}
            onPose={pose}
            onStop={engage}
          />
          <CameraPanel url={cameraUrl(connection)} />
          <ServoPanel />
        </main>
        {drawer && (
          <NetworkDrawer
            section={drawer}
            link={linkKind}
            apiUrl={API_URL}
            connection={connection}
            onConnection={updateConnection}
            onTest={testConnection}
            test={test}
            onClose={() => setDrawer(null)}
          />
        )}
      </div>
    </>
  );
}
