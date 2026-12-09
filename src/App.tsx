import { useMemo, useState } from 'react';
import { ApiError, createRobotApi } from './api/robotApi';
import { CameraPanel } from './components/CameraPanel';
import { Header } from './components/Header';
import { HelpDrawer, type LinkKind, type TestResult } from './components/HelpDrawer';
import { AlertIcon } from './components/icons';
import { ModelPanel } from './components/ModelPanel';
import { MovementPanel } from './components/MovementPanel';
import { ReleaseConfirm } from './components/ReleaseConfirm';
import { TelemetryPanel } from './components/TelemetryPanel';
import { TokenForm } from './components/TokenForm';
import {
  activeProfile,
  cameraUrl,
  loadSettings,
  saveSettings,
  type Settings,
} from './domain/connection';
import { useDrive } from './hooks/useDrive';
import { useEmergencyStop } from './hooks/useEmergencyStop';
import { useMovementKeys } from './hooks/useMovementKeys';
import { useRobotLink } from './hooks/useRobotLink';

const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

type Props = {
  /** Fabrique du client : remplacée par un double dans les tests (aucun appel réseau réel). */
  createApi?: typeof createRobotApi;
};

export function App({ createApi = createRobotApi }: Props) {
  // Le jeton ne vit qu'ici, en mémoire : ni stockage du navigateur, ni URL.
  const [token, setToken] = useState<string | null>(null);
  const api = useMemo(() => (token ? createApi(API_URL, token) : null), [token, createApi]);
  const { link, latencyMs, telemetry, error } = useRobotLink(api);

  // Liaison : jamais de valeur périmée affichée quand elle est perdue.
  const lost = api !== null && !link;
  const shown = api && link ? telemetry : null;
  const linkKind: LinkKind = !api ? 'none' : lost ? 'lost' : telemetry ? 'ok' : 'connecting';

  const stop = useEmergencyStop(api, shown?.emergencyStopped === true);
  const drive = useDrive(api, shown);
  const gate = !api
    ? 'Ouvrir une session pour commander.'
    : stop.active
      ? "Arrêt d'urgence enclenché : commandes fermées."
      : lost
        ? 'Liaison perdue : commandes fermées.'
        : undefined;
  useMovementKeys({ enabled: gate === undefined, onMove: (m) => void drive.move(m) });

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const updateSettings = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
  };

  // Aide : ouverte au départ (la saisie du jeton s'y trouve), rouverte par la perte de liaison.
  const [drawer, setDrawer] = useState(true);
  const [wasLost, setWasLost] = useState(false);
  if (lost !== wasLost) {
    setWasLost(lost);
    if (lost) setDrawer(true);
  }
  const [test, setTest] = useState<TestResult>(null);
  const testConnection = api
    ? async () => {
        setTest(null);
        try {
          await api.telemetry();
          setTest({ ok: true, text: 'Le robot répond (GET /v1/telemetry).' });
        } catch (e) {
          setTest({ ok: false, text: e instanceof ApiError ? e.message : 'Erreur inattendue.' });
        }
      }
    : null;

  const connected = api !== null && link && telemetry?.connected === true;
  const failure =
    drive.outcome && !drive.outcome.ok ? drive.outcome.text : (stop.message ?? error?.message);

  return (
    <>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <a className="skip skip2" href="#estop">
        Aller à l&apos;arrêt d&apos;urgence
      </a>
      <Header
        link={linkKind}
        inactive={telemetry?.connected === false}
        latencyMs={api && link ? latencyMs : null}
        helpOpen={drawer}
        onHelp={() => setDrawer((d) => !d)}
        stopActive={stop.active}
        onEngage={stop.engage}
        onRequestRelease={stop.askRelease}
      />
      {stop.active && stop.confirming && (
        <ReleaseConfirm
          error={stop.message}
          onConfirm={() => void stop.release()}
          onCancel={stop.cancelRelease}
        />
      )}
      <div className="layout">
        <main id="main" tabIndex={-1} className="studio">
          <ModelPanel
            telemetry={shown}
            lost={lost}
            order={drive.order}
            placement={drive.placement}
            expected={drive.expected}
          />
          <div className="col col-left">
            <TelemetryPanel telemetry={shown} />
            <MovementPanel
              disabled={gate !== undefined}
              gate={gate}
              speed={drive.speed}
              steps={drive.steps}
              active={drive.order?.kind === 'move' ? drive.order.move : null}
              onSpeed={drive.setSpeed}
              onSteps={drive.setSteps}
              onMove={(m) => void drive.move(m)}
              onPose={(p) => void drive.pose(p)}
              onStop={stop.engage}
            />
          </div>
          <div className={`col col-right${connected ? ' wide' : ''}`} hidden={drawer}>
            <CameraPanel url={cameraUrl(activeProfile(settings))} large={connected} />
          </div>
          <div className="toasts">
            <p className="toast" role="status">
              {drive.pending ? 'Commande en cours…' : drive.outcome?.ok ? drive.outcome.text : ''}
            </p>
            <p className="toast err" role="alert">
              {failure ? (
                <>
                  <AlertIcon size={14} /> {failure}
                </>
              ) : (
                ''
              )}
            </p>
          </div>
        </main>
        {drawer && (
          <HelpDrawer
            link={linkKind}
            settings={settings}
            onSettings={updateSettings}
            onTest={testConnection}
            test={test}
            onClose={() => setDrawer(false)}
            session={
              <TokenForm
                connected={api !== null}
                onSubmit={(t) => {
                  setToken(t);
                  setDrawer(false);
                }}
                onClear={() => setToken(null)}
              />
            }
          />
        )}
      </div>
      <div className="sr" role="status">
        {connected ? 'Robot connecté.' : ''}
      </div>
    </>
  );
}
