/**
 * Client de l'API de contrôle v1 (backend). Contrat : `docs/web-services/openapi.yaml` de
 * picrawler-backend. Aucune donnée n'est conservée ici, le jeton reste en mémoire.
 *
 * Les erreurs sont lues en `application/problem+json` (RFC 9457) et classées d'après le champ
 * `type` (`urn:peewee:problem:<slug>`), jamais d'après `detail`. Aucune requête n'est rejouée
 * automatiquement : `POST /v1/movements` n'est pas idempotent, un second essai ferait marcher
 * le robot deux fois.
 */
import { LIMITS } from '../domain/limits';

export type Posture = 'sitting' | 'standing' | 'moving';
export type TargetPosture = 'sitting' | 'standing';

/** Une mesure que le robot ne sait pas faire vaut `null` (affichée « — »). */
export type Telemetry = {
  posture: Posture;
  connected: boolean;
  emergencyStopped: boolean;
  batteryVoltage: number | null;
  cpuTemperatureCelsius: number | null;
};

export type MovementRequest =
  | { type: 'walk'; direction: 'forward' | 'backward'; steps: number; speed: number }
  | { type: 'turn'; direction: 'left' | 'right'; steps: number; speed: number };

export type Movement = {
  id: string;
  type: 'walk' | 'turn';
  direction: 'forward' | 'backward' | 'left' | 'right';
  steps: number;
  speed: number;
  requestedAt: string;
};

/** Détail de problème (RFC 9457) tel que le contrat le décrit. */
export type Problem = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: { pointer: string; detail: string }[];
};

export type ApiErrorKind =
  | 'auth' // 401 unauthorized
  | 'estop' // 409 emergency-stop-active
  | 'safety' // 422 speed-out-of-range
  | 'invalid' // 422 validation-failed
  | 'server' // 500
  | 'network' // aucune réponse
  | 'unexpected'; // tout autre refus (400, 404, 405, 406, 415, type inconnu…)

const PROBLEM_PREFIX = 'urn:peewee:problem:';

const SLUG_KIND: Record<string, ApiErrorKind> = {
  unauthorized: 'auth',
  'emergency-stop-active': 'estop',
  'speed-out-of-range': 'safety',
  'validation-failed': 'invalid',
};

/** Messages affichés à l'opératrice. Fixes : le `detail` du serveur n'est jamais affiché. */
export const ERROR_MESSAGES: Record<ApiErrorKind, string> = {
  auth: 'Jeton absent ou refusé. Se reconnecter avec un jeton valide.',
  estop: "Arrêt d'urgence enclenché. Le réarmer avant de commander le robot.",
  safety: `Vitesse hors plage. Choisir une valeur de ${LIMITS.speedMin} à ${LIMITS.speedMax}.`,
  invalid: 'Valeurs invalides. Vérifier le nombre de pas et la vitesse.',
  server: 'Erreur du robot. Réessayer dans un instant.',
  network: 'Robot injoignable.',
  unexpected: 'Réponse inattendue du robot. Réessayer ou contacter le support.',
};

/** Ajouté quand l'issue d'un déplacement est inconnue : il a pu être exécuté. */
const MOVEMENT_UNKNOWN =
  " L'ordre a peut-être été exécuté : vérifier le robot avant de le renvoyer.";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status: number | null = null,
    readonly problem: Problem | null = null,
  ) {
    super(message);
  }
}

function isProblem(data: unknown): data is Problem {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as Problem).type === 'string' &&
    typeof (data as Problem).status === 'number'
  );
}

/** Classe une réponse d'erreur : par `type` d'abord ; `about:blank` ou absent, par le statut. */
export function classifyError(status: number, problem: Problem | null): ApiErrorKind {
  const type = problem?.type;
  if (type?.startsWith(PROBLEM_PREFIX)) {
    return SLUG_KIND[type.slice(PROBLEM_PREFIX.length)] ?? 'unexpected';
  }
  if (type === undefined || type === 'about:blank') {
    if (status === 401) return 'auth';
    if (status >= 500) return 'server';
  }
  return 'unexpected';
}

function parseTelemetry(data: unknown): Telemetry {
  const d = data as Partial<Record<keyof Telemetry, unknown>> | null;
  const postures: unknown[] = ['sitting', 'standing', 'moving'];
  if (
    !d ||
    !postures.includes(d.posture) ||
    typeof d.connected !== 'boolean' ||
    typeof d.emergencyStopped !== 'boolean'
  ) {
    throw new ApiError('unexpected', ERROR_MESSAGES.unexpected);
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    posture: d.posture as Posture,
    connected: d.connected,
    emergencyStopped: d.emergencyStopped,
    batteryVoltage: num(d.batteryVoltage),
    cpuTemperatureCelsius: num(d.cpuTemperatureCelsius),
  };
}

export type RobotApi = ReturnType<typeof createRobotApi>;

/** `baseUrl` : racine du backend, sans `/v1` (le préfixe est ajouté ici). */
export function createRobotApi(baseUrl: string, token: string, fetcher: typeof fetch = fetch) {
  const root = `${baseUrl.replace(/\/+$/, '')}/v1`;

  /** Une seule requête, jamais rejouée. `movement` : si elle échoue sans refus net, l'issue est inconnue. */
  async function call(
    method: 'GET' | 'PUT' | 'POST',
    path: string,
    body?: unknown,
    movement = false,
  ): Promise<Response> {
    const unknown = movement ? MOVEMENT_UNKNOWN : '';
    let res: Response;
    try {
      res = await fetcher(`${root}${path}`, {
        method,
        headers: {
          Accept: 'application/json, application/problem+json',
          Authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('network', ERROR_MESSAGES.network + unknown);
    }
    if (res.ok) return res;
    let problem: Problem | null = null;
    try {
      const data: unknown = await res.json();
      if (isProblem(data)) problem = data;
    } catch {
      /* corps absent ou non JSON */
    }
    const kind = classifyError(res.status, problem);
    // Un refus net (401, 409, 422…) prouve que rien n'a bougé ; 5xx et réponse inconnue, non.
    const maybeRan = kind === 'server' || kind === 'unexpected';
    throw new ApiError(kind, ERROR_MESSAGES[kind] + (maybeRan ? unknown : ''), res.status, problem);
  }

  const noContent = async (...args: Parameters<typeof call>) => {
    await call(...args); // 204 : aucun corps à lire
  };

  const setPosture = (posture: TargetPosture, speed: number) =>
    noContent('PUT', '/posture', { posture, speed });
  const setEmergencyStop = (active: boolean) => noContent('PUT', '/emergency-stop', { active });
  const move = async (request: MovementRequest): Promise<Movement> => {
    const data = (await (await call('POST', '/movements', request, true)).json()) as Movement;
    return data;
  };

  return {
    telemetry: async () => parseTelemetry(await (await call('GET', '/telemetry')).json()),
    heartbeat: () => noContent('PUT', '/heartbeat'),
    setPosture,
    stand: (speed: number) => setPosture('standing', speed),
    sit: (speed: number) => setPosture('sitting', speed),
    move,
    walk: (direction: 'forward' | 'backward', steps: number, speed: number) =>
      move({ type: 'walk', direction, steps, speed }),
    turn: (direction: 'left' | 'right', steps: number, speed: number) =>
      move({ type: 'turn', direction, steps, speed }),
    setEmergencyStop,
    emergencyStop: () => setEmergencyStop(true),
    resetEmergencyStop: () => setEmergencyStop(false),
  };
}
