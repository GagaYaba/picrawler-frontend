import { useMemo, useState } from 'react';
import { ApiError, createRobotApi } from './api/robotApi';
import { Brand } from './components/Brand';
import { CameraPanel } from './components/CameraPanel';
import { EmergencyStop } from './components/EmergencyStop';
import { HelpDrawer, type LinkKind, type TestResult } from './components/HelpDrawer';
import { ModelPanel, type Expected, type Order } from './components/ModelPanel';
import { MOVE_CARD_ID, MovementPanel, type Move, type Pose } from './components/MovementPanel';
import { ReleaseConfirm } from './components/ReleaseConfirm';
import { TelemetryPanel } from './components/TelemetryPanel';
import { TokenForm } from './components/TokenForm';
import { cameraUrl, loadSettings, saveSettings, type Settings } from './domain/connection';
import { ABSENT } from './domain/format';
import { advance, ORIGIN, type Placement } from './domain/preview';
import { AlertIcon, HeartIcon, HelpIcon } from './components/icons';
import { useCommands } from './hooks/useCommands';
import { useEmergencyStop } from './hooks/useEmergencyStop';
import { useMovementKeys } from './hooks/useMovementKeys';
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
  const { pending, outcome, run, report, busy } = useCommands(api);
  const [speed, setSpeed] = useState(40);
  const [steps, setSteps] = useState('2');

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const updateSettings = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
  };
  const connection =
    settings.profiles.find((x) => x.id === settings.active) ?? settings.profiles[0];

  // Liaison : jamais de valeur périmée affichée quand elle est perdue.
  const lost = api !== null && !link;
  const shown = api && link ? telemetry : null;
  const linkKind: LinkKind = !api ? 'none' : lost ? 'lost' : telemetry ? 'ok' : 'connecting';
  const pill =
    LINK_PILL[linkKind === 'ok' && telemetry?.connected === false ? 'inactive' : linkKind];

  const stop = useEmergencyStop(api, shown?.emergencyStopped === true);
  const estop = stop.active;
  const engage = stop.engage;

  // Aperçu 3D : ordre en cours d'envoi, position d'après les ordres acceptés, posture attendue.
  const [order, setOrder] = useState<Order | null>(null);
  const [placement, setPlacement] = useState<Placement>(ORIGIN);
  const [expected, setExpected] = useState<Expected | null>(null);

  const move = async (m: Move) => {
    if (busy()) return;
    const count = Number(steps);
    if (!(Number.isInteger(count) && count >= 1)) {
      return report("Nombre de pas invalide. Saisir un entier d'au moins 1.");
    }
    const before = placement;
    setOrder({ kind: 'move', move: m });
    setPlacement(advance(before, m, count));
    const ok = await run(MOVE_LABEL[m], (a) => {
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
    setOrder(null);
    // Ordre refusé ou sans réponse : le modèle revient où il était.
    if (ok !== true) setPlacement(before);
    else setExpected({ posture: 'standing', since: shown });
  };
  const pose = async (p: Pose) => {
    if (busy()) return;
    setOrder({ kind: 'pose', pose: p });
    const ok = await run(p === 'sit' ? 'Assis' : 'Debout', (a) =>
      p === 'sit' ? a.sit(speed) : a.stand(speed),
    );
    setOrder(null);
    if (ok === true) setExpected({ posture: p === 'sit' ? 'sitting' : 'standing', since: shown });
  };
  const [lettersEverywhere, setLettersEverywhere] = useState(false);

  // Assistant réseau et SSH.
  // Ouvert au départ : la saisie du jeton s'y trouve ; il se referme à l'ouverture de la session.
  const [drawer, setDrawer] = useState(true);
  const [test, setTest] = useState<TestResult>(null);
  const [wasLost, setWasLost] = useState(false);
  // La perte de liaison ouvre l'assistant, sans déplacer le focus.
  if (lost !== wasLost) {
    setWasLost(lost);
    if (lost) setDrawer(true);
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
  useMovementKeys({
    enabled: gate === undefined,
    onMove: (m) => void move(m),
    lettersEverywhere,
    scopeId: MOVE_CARD_ID,
  });
  const problem = stop.message ?? error?.message ?? null;
  const connected = api !== null && link && telemetry?.connected === true;

  const notice = outcome && !outcome.ok ? outcome.text : problem ? problem : null;

  return (
    <>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <a className="skip skip2" href="#estop">
        Aller à l&apos;arrêt d&apos;urgence
      </a>
      <header className="top">
        <Brand />
        <span className="vsep" aria-hidden="true" />
        <dl className="status" aria-label="État de la liaison">
          <div>
            <dt>Liaison :</dt>
            <dd className={`pill ${linkKind}`}>
              {linkKind === 'lost' ? (
                <AlertIcon size={14} />
              ) : (
                <span aria-hidden="true">{pill[0]}</span>
              )}{' '}
              {pill[1]}
            </dd>
          </div>
          <div>
            <dt>Pulsation :</dt>
            <dd>
              {api && link && latencyMs !== null ? (
                <>
                  <HeartIcon /> OK ({latencyMs} ms)
                </>
              ) : (
                ABSENT
              )}
            </dd>
          </div>
        </dl>
        <div className="actions">
          <button
            type="button"
            className="btn"
            aria-pressed={drawer}
            aria-controls="drawer"
            onClick={() => setDrawer((d) => !d)}
          >
            <HelpIcon /> Aide
          </button>
          <EmergencyStop active={estop} onEngage={engage} onRequestRelease={stop.askRelease} />
        </div>
      </header>
      {estop && stop.confirming && (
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
            order={order}
            placement={placement}
            expected={expected}
          />
          <div className="col col-left">
            <TelemetryPanel telemetry={shown} />
            <MovementPanel
              disabled={gate !== undefined}
              gate={gate}
              speed={speed}
              steps={steps}
              active={order?.kind === 'move' ? order.move : null}
              lettersEverywhere={lettersEverywhere}
              onLettersEverywhere={setLettersEverywhere}
              onSpeed={setSpeed}
              onSteps={setSteps}
              onMove={(m) => void move(m)}
              onPose={(p) => void pose(p)}
              onStop={engage}
            />
          </div>
          <div className={`col col-right${connected ? ' wide' : ''}`} hidden={drawer}>
            <CameraPanel url={cameraUrl(connection)} large={connected} />
          </div>
          <div className="toasts">
            <p className="toast" role="status">
              {pending ? 'Commande en cours…' : outcome?.ok ? outcome.text : ''}
            </p>
            <p className="toast err" role="alert">
              {notice ? (
                <>
                  <AlertIcon size={14} /> {notice}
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
