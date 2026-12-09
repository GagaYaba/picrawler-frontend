import { describe, expect, it, vi } from 'vitest';
import { ApiError, classifyError, createRobotApi, ERROR_MESSAGES } from './robotApi';

const problem = (slug: string, status: number, extra: object = {}) => ({
  type: slug === 'about:blank' ? slug : `urn:peewee:problem:${slug}`,
  title: 'Titre',
  status,
  ...extra,
});

const reply = (status: number, body?: unknown, contentType = 'application/json') =>
  vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': contentType },
      }),
  );

const make = (f: ReturnType<typeof reply>) =>
  createRobotApi('http://robot/', 'jeton', f as unknown as typeof fetch);

const firstCall = (f: ReturnType<typeof reply>) =>
  f.mock.calls[0] as unknown as [string, RequestInit];

describe('routes et corps du contrat v1', () => {
  it('lit la télémétrie en camelCase sur GET /v1/telemetry, avec le jeton', async () => {
    const f = reply(200, {
      posture: 'sitting',
      connected: true,
      emergencyStopped: false,
      batteryVoltage: 7.6,
      cpuTemperatureCelsius: null,
    });
    const t = await make(f).telemetry();
    const [url, init] = firstCall(f);
    expect(url).toBe('http://robot/v1/telemetry');
    expect(init.method).toBe('GET');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jeton');
    expect(init.body).toBeUndefined();
    expect(t).toEqual({
      posture: 'sitting',
      connected: true,
      emergencyStopped: false,
      batteryVoltage: 7.6,
      cpuTemperatureCelsius: null,
    });
  });

  it('garde null pour une mesure absente, sans la remplacer', async () => {
    const f = reply(200, {
      posture: 'standing',
      connected: true,
      emergencyStopped: true,
      batteryVoltage: null,
      cpuTemperatureCelsius: null,
    });
    const t = await make(f).telemetry();
    expect(t.batteryVoltage).toBeNull();
    expect(t.cpuTemperatureCelsius).toBeNull();
  });

  it('refuse une télémétrie hors contrat plutôt que de la compléter', async () => {
    const f = reply(200, { posture: 'dancing' });
    await expect(make(f).telemetry()).rejects.toMatchObject({ kind: 'unexpected' });
  });

  it.each([
    ['stand', 'standing'],
    ['sit', 'sitting'],
  ] as const)('%s : PUT /v1/posture, réponse 204 sans corps', async (name, posture) => {
    const f = reply(204);
    await expect(make(f)[name](40)).resolves.toBeUndefined();
    const [url, init] = firstCall(f);
    expect(url).toBe('http://robot/v1/posture');
    expect(init.method).toBe('PUT');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ posture, speed: 40 });
  });

  it('walk : POST /v1/movements, 201 avec le mouvement', async () => {
    const movement = {
      id: 'mv-0001',
      type: 'walk',
      direction: 'forward',
      steps: 3,
      speed: 40,
      requestedAt: '2026-12-10T09:30:00+01:00',
    };
    const f = reply(201, movement);
    await expect(make(f).walk('forward', 3, 40)).resolves.toEqual(movement);
    const [url, init] = firstCall(f);
    expect(url).toBe('http://robot/v1/movements');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      type: 'walk',
      direction: 'forward',
      steps: 3,
      speed: 40,
    });
  });

  it('turn : POST /v1/movements avec type turn', async () => {
    const f = reply(201, { id: 'mv-2' });
    await make(f).turn('left', 2, 40);
    expect(JSON.parse(firstCall(f)[1].body as string)).toEqual({
      type: 'turn',
      direction: 'left',
      steps: 2,
      speed: 40,
    });
  });

  it("arrêt d'urgence : PUT /v1/emergency-stop avec active, 204", async () => {
    for (const [call, active] of [
      ['emergencyStop', true],
      ['resetEmergencyStop', false],
    ] as const) {
      const f = reply(204);
      await expect(make(f)[call]()).resolves.toBeUndefined();
      const [url, init] = firstCall(f);
      expect(url).toBe('http://robot/v1/emergency-stop');
      expect(init.method).toBe('PUT');
      expect(JSON.parse(init.body as string)).toEqual({ active });
    }
  });

  it('pulsation : PUT /v1/heartbeat sans corps ni Content-Type, 204', async () => {
    const f = reply(204);
    await expect(make(f).heartbeat()).resolves.toBeUndefined();
    const [url, init] = firstCall(f);
    expect(url).toBe('http://robot/v1/heartbeat');
    expect(init.method).toBe('PUT');
    expect(init.body).toBeUndefined();
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });
});

describe('erreurs application/problem+json', () => {
  it.each([
    [401, 'unauthorized', 'auth'],
    [409, 'emergency-stop-active', 'estop'],
    [422, 'speed-out-of-range', 'safety'],
    [422, 'validation-failed', 'invalid'],
  ] as const)('%i %s → %s, message en français', async (status, slug, kind) => {
    const f = reply(
      status,
      problem(slug, status, { detail: 'texte libre du serveur' }),
      'application/problem+json',
    );
    const err = await make(f)
      .sit(40)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ kind, status, message: ERROR_MESSAGES[kind] });
    expect((err as ApiError).message).not.toContain('serveur');
  });

  it('décide avec type, jamais avec detail', async () => {
    const f = reply(
      422,
      problem('validation-failed', 422, { detail: 'la vitesse doit être comprise entre 20 et 70' }),
      'application/problem+json',
    );
    await expect(make(f).sit(40)).rejects.toMatchObject({ kind: 'invalid' });
  });

  it("500 about:blank → server ; le détail du serveur n'est pas affiché", async () => {
    const f = reply(
      500,
      problem('about:blank', 500, { detail: 'trace' }),
      'application/problem+json',
    );
    await expect(make(f).telemetry()).rejects.toMatchObject({
      kind: 'server',
      message: ERROR_MESSAGES.server,
    });
  });

  it('un statut sans problème lisible retombe sur le statut (401, 5xx)', async () => {
    await expect(make(reply(401)).heartbeat()).rejects.toMatchObject({ kind: 'auth' });
    await expect(make(reply(502, '<html>')).heartbeat()).rejects.toMatchObject({ kind: 'server' });
  });

  it('un type inconnu ou un autre refus (400, 404, 405, 406, 415) reste générique', async () => {
    for (const status of [400, 404, 405, 406, 415]) {
      const f = reply(status, problem('autre-chose', status), 'application/problem+json');
      await expect(make(f).sit(40)).rejects.toMatchObject({ kind: 'unexpected', status });
    }
    expect(classifyError(404, null)).toBe('unexpected');
  });

  it('signale un robot injoignable', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('fail');
    });
    const err = await createRobotApi('http://r', 'j', f as unknown as typeof fetch)
      .heartbeat()
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).kind).toBe('network');
  });
});

describe('POST /v1/movements : jamais rejoué', () => {
  it('un seul appel après une erreur 500', async () => {
    const f = reply(500, problem('about:blank', 500), 'application/problem+json');
    const err = await make(f)
      .walk('forward', 3, 40)
      .catch((e: unknown) => e);
    expect(f).toHaveBeenCalledTimes(1);
    expect((err as ApiError).message).toContain('peut-être été exécuté');
  });

  it('un seul appel après une coupure réseau, avec avertissement', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('fail');
    });
    const err = await createRobotApi('http://r', 'j', f as unknown as typeof fetch)
      .turn('left', 1, 40)
      .catch((e: unknown) => e);
    expect(f).toHaveBeenCalledTimes(1);
    expect((err as ApiError).kind).toBe('network');
    expect((err as ApiError).message).toContain('peut-être été exécuté');
  });

  it("un refus net n'ajoute pas l'avertissement (rien n'a bougé)", async () => {
    const f = reply(409, problem('emergency-stop-active', 409), 'application/problem+json');
    const err = await make(f)
      .walk('forward', 1, 40)
      .catch((e: unknown) => e);
    expect(f).toHaveBeenCalledTimes(1);
    expect((err as ApiError).message).toBe(ERROR_MESSAGES.estop);
  });
});
