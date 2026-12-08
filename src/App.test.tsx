import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { App } from './App';
import { ApiError, type RobotApi, type Telemetry } from './api/robotApi';

const TELE: Telemetry = {
  posture: 'sitting',
  connected: true,
  emergencyStopped: false,
  batteryVoltage: null,
  cpuTemperatureCelsius: null,
};

/** Double du client : aucun appel réseau réel. */
function fakeApi(over: Partial<Record<keyof RobotApi, unknown>> = {}) {
  const api = {
    telemetry: vi.fn(async () => TELE),
    heartbeat: vi.fn(async () => undefined),
    stand: vi.fn(async () => undefined),
    sit: vi.fn(async () => undefined),
    walk: vi.fn(async () => ({ id: 'mv-1' })),
    turn: vi.fn(async () => ({ id: 'mv-2' })),
    emergencyStop: vi.fn(async () => undefined),
    resetEmergencyStop: vi.fn(async () => undefined),
    ...over,
  };
  return api as unknown as RobotApi & typeof api;
}

async function openSession(api: ReturnType<typeof fakeApi>) {
  const createApi = vi.fn(() => api);
  const user = userEvent.setup();
  render(<App createApi={createApi as never} />);
  await user.type(screen.getByLabelText("Jeton de l'opératrice"), 'secret');
  await user.click(screen.getByRole('button', { name: 'Ouvrir la session' }));
  return { user, createApi };
}

describe('shell', () => {
  it('exposes skip links to the content and to the emergency stop', () => {
    render(<App createApi={vi.fn() as never} />);
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('link', { name: /arrêt d'urgence/ })).toHaveAttribute('href', '#estop');
  });

  it('shows the 3D model area and no simulated robot data before a session', () => {
    const createApi = vi.fn();
    render(<App createApi={createApi as never} />);
    expect(screen.getByRole('region', { name: 'Modèle 3D du PiCrawler' })).toBeInTheDocument();
    expect(screen.getByText('Robot non connecté.')).toBeInTheDocument();
    const tele = screen.getByRole('region', { name: 'État du robot' });
    expect(within(tele).getAllByText('—')).toHaveLength(5);
    expect(createApi).not.toHaveBeenCalled();
  });

  it('has no « Saluer » control: the contract has no route for it', () => {
    render(<App createApi={vi.fn() as never} />);
    expect(screen.queryByRole('button', { name: 'Saluer' })).not.toBeInTheDocument();
  });
});

describe('session and token', () => {
  it('keeps the token in memory only and empties the field', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { createApi } = await openSession(fakeApi());
    expect(createApi).toHaveBeenCalledWith(expect.any(String), 'secret');
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('secret');
    expect(window.location.href).not.toContain('secret');
    expect(screen.queryByLabelText("Jeton de l'opératrice")).not.toBeInTheDocument();
    setItem.mockRestore();
  });

  it('closing the session forgets the token and the robot data', async () => {
    const { user } = await openSession(fakeApi());
    await screen.findByText('Robot connecté.');
    await user.click(screen.getByRole('button', { name: 'Fermer la session' }));
    expect(screen.getByLabelText("Jeton de l'opératrice")).toHaveValue('');
    expect(screen.getByText('Robot non connecté.')).toBeInTheDocument();
  });
});

describe('telemetry', () => {
  it('shows the measures, « — » for an absent one, and sends heartbeats', async () => {
    const api = fakeApi({
      telemetry: vi.fn(async () => ({ ...TELE, batteryVoltage: 7.64 })),
    });
    await openSession(api);
    const tele = screen.getByRole('region', { name: 'État du robot' });
    await waitFor(() => expect(within(tele).getByText('7,6 V')).toBeInTheDocument());
    expect(within(tele).getByText('Assis')).toBeInTheDocument();
    expect(within(tele).getByText('—')).toBeInTheDocument(); // température absente
    expect(api.heartbeat).toHaveBeenCalled();
  });

  it('shows the French message when the token is refused', async () => {
    const api = fakeApi({
      heartbeat: vi.fn(async () => {
        throw new ApiError(
          'auth',
          'Jeton absent ou refusé. Se reconnecter avec un jeton valide.',
          401,
        );
      }),
    });
    await openSession(api);
    expect(await screen.findByText(/Jeton absent ou refusé/)).toBeInTheDocument();
    expect(await screen.findByText('Liaison perdue.')).toBeInTheDocument();
  });
});

describe('commands', () => {
  it('are closed before a session', () => {
    render(<App createApi={vi.fn() as never} />);
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
    expect(screen.getByText('Ouvrir une session pour commander')).toBeInTheDocument();
  });

  it('send posture, walk and turn with the chosen speed and steps', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Debout' }));
    await waitFor(() => expect(api.stand).toHaveBeenCalledWith(40));
    await user.click(screen.getByRole('button', { name: 'Assis' }));
    await waitFor(() => expect(api.sit).toHaveBeenCalledWith(40));
    await user.clear(screen.getByLabelText('Nombre de pas'));
    await user.type(screen.getByLabelText('Nombre de pas'), '3');
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('forward', 3, 40));
    await user.click(screen.getByRole('button', { name: 'Reculer' }));
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('backward', 3, 40));
    await user.click(screen.getByRole('button', { name: 'Gauche' }));
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('left', 3, 40));
    await user.click(screen.getByRole('button', { name: 'Droite' }));
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('right', 3, 40));
    expect(await screen.findByText('Tourner à droite : effectué.')).toBeInTheDocument();
  });

  it('refuse an invalid step count without calling the robot', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.clear(screen.getByLabelText('Nombre de pas'));
    await user.type(screen.getByLabelText('Nombre de pas'), '0');
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    expect(await screen.findByText(/Nombre de pas invalide/)).toBeInTheDocument();
    expect(api.walk).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'estop', "Arrêt d'urgence enclenché. Le réarmer avant de commander le robot."],
    [422, 'safety', 'Vitesse hors plage. Choisir une valeur de 20 à 70.'],
    [500, 'server', 'Erreur du robot. Réessayer dans un instant.'],
    [404, 'unexpected', 'Réponse inattendue du robot. Réessayer ou contacter le support.'],
    [405, 'unexpected', 'Réponse inattendue du robot. Réessayer ou contacter le support.'],
  ] as const)('show the French message for a %i', async (status, kind, text) => {
    const api = fakeApi({
      sit: vi.fn(async () => {
        throw new ApiError(kind, text, status);
      }),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Assis' }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('never replay a walk that failed', async () => {
    const api = fakeApi({
      walk: vi.fn(async () => {
        throw new ApiError('server', 'Erreur du robot.', 500);
      }),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    await screen.findByText('Erreur du robot.');
    await new Promise((r) => setTimeout(r, 1200));
    expect(api.walk).toHaveBeenCalledTimes(1);
  });

  it('run one command at a time', async () => {
    let release: () => void = () => {};
    const api = fakeApi({
      walk: vi.fn(() => new Promise((res) => (release = () => res({ id: 'mv-1' })))),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    expect(api.walk).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Commande en cours…')).toBeInTheDocument();
    release();
    expect(await screen.findByText('Avancer : effectué.')).toBeInTheDocument();
  });
});

describe('emergency stop', () => {
  it('engages on Escape and is not released by a second Escape', async () => {
    const user = userEvent.setup();
    render(<App createApi={vi.fn() as never} />);
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
  });

  it('is released only by an explicit action on the button', async () => {
    const user = userEvent.setup();
    render(<App createApi={vi.fn() as never} />);
    await user.click(screen.getByRole('button', { name: "Arrêt d'urgence" }));
    await user.click(screen.getByRole('button', { name: 'Réarmer' }));
    expect(screen.getByRole('button', { name: "Arrêt d'urgence" })).toBeInTheDocument();
  });

  it('has no single-character keyboard shortcut', async () => {
    const user = userEvent.setup();
    render(<App createApi={vi.fn() as never} />);
    await user.keyboard('12 ');
    expect(screen.getByRole('button', { name: "Arrêt d'urgence" })).toBeInTheDocument();
  });

  it('Escape sends the stop, closes the commands, and only the button releases it', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await screen.findByText('Robot connecté.');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(api.emergencyStop).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(api.resetEmergencyStop).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Réarmer' }));
    await waitFor(() => expect(api.resetEmergencyStop).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('button', { name: "Arrêt d'urgence" })).toBeInTheDocument();
  });

  it('keeps the stop engaged when the release fails', async () => {
    const api = fakeApi({
      resetEmergencyStop: vi.fn(async () => {
        throw new ApiError(
          'auth',
          'Jeton absent ou refusé. Se reconnecter avec un jeton valide.',
          401,
        );
      }),
    });
    const { user } = await openSession(api);
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Réarmer' }));
    expect(await screen.findAllByText(/Jeton absent ou refusé/)).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
  });

  it('shows an engaged stop reported by the robot, reachable from the footer', async () => {
    const api = fakeApi({
      telemetry: vi.fn(async () => ({ ...TELE, emergencyStopped: true })),
    });
    await openSession(api);
    expect(await screen.findByRole('button', { name: 'Réarmer' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { name: 'Sécurité' })).toContainElement(
      screen.getByRole('button', { name: 'Réarmer' }),
    );
  });
});
