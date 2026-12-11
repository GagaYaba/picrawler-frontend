import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { App } from './App';
import { ModelPanel } from './components/ModelPanel';
import { ORIGIN } from './domain/preview';
import { ApiError, type RobotApi, type Telemetry } from './api/robotApi';

const scene = vi.hoisted(() => ({
  created: vi.fn(),
  dispose: vi.fn(),
  setState: vi.fn(),
}));
vi.mock('./scene/robotScene', () => ({
  createRobotScene: async () => {
    scene.created();
    return { setState: scene.setState, dispose: scene.dispose, rotate: vi.fn() };
  },
}));

const TELE: Telemetry = {
  posture: 'sitting',
  connected: true,
  emergencyStopped: false,
  batteryVoltage: null,
  cpuTemperatureCelsius: null,
};

const AUTH = 'Jeton absent ou refusé. Se reconnecter avec un jeton valide.';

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
  await user.type(screen.getByLabelText("Jeton de l'utilisatrice"), 'secret');
  await user.click(screen.getByRole('button', { name: 'Ouvrir la session' }));
  return { user, createApi };
}

/** Sans session, le tiroir (saisie du jeton) est ouvert au départ ; on le ferme pour voir les cartes. */
const noApp = () => {
  render(<App createApi={vi.fn() as never} />);
  fireEvent.click(screen.getByRole('button', { name: "Fermer l'aide" }));
};
const header = () => screen.getByRole('banner');
const stopButton = () => screen.getByRole('button', { name: /Arrêt (d'urgence|enclenché)/ });

beforeEach(() => {
  localStorage.clear();
  scene.created.mockClear();
  scene.dispose.mockClear();
  scene.setState.mockClear();
});

describe('shell', () => {
  it('exposes skip links to the content and to the emergency stop', () => {
    noApp();
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('link', { name: /arrêt d'urgence/ })).toHaveAttribute('href', '#estop');
  });

  it('shows every block of the studio, with « — » and no simulated data before a session', () => {
    const createApi = vi.fn();
    render(<App createApi={createApi as never} />);
    fireEvent.click(screen.getByRole('button', { name: "Fermer l'aide" }));
    expect(screen.getByRole('region', { name: 'Modèle 3D du PiCrawler' })).toBeInTheDocument();
    for (const name of ['Télémétrie', 'Commandes de déplacement', 'Flux caméra']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(within(header()).getByText('Non connecté')).toBeInTheDocument();
    expect(within(header()).getAllByText('—')).toHaveLength(1); // pulsation
    // La télémétrie n'est affichée qu'une fois : dans sa carte, pas dans le bandeau.
    expect(within(header()).queryByText(/Batterie|CPU/)).not.toBeInTheDocument();
    expect(screen.getByText('Vue 3D — posture : —')).toBeInTheDocument();
    expect(createApi).not.toHaveBeenCalled();
  });

  it('has no « Saluer » control: the contract has no route for it', () => {
    noApp();
    expect(screen.queryByRole('button', { name: 'Saluer' })).not.toBeInTheDocument();
  });

  it('shows nothing the v1 contract cannot provide: no servo card, no Wi-Fi signal, no calibration', () => {
    noApp();
    expect(screen.queryByRole('region', { name: /Servomoteurs/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Signal/)).not.toBeInTheDocument();
    expect(screen.queryByText(/non mesuré/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Calibration/ })).not.toBeInTheDocument();
    const tele = screen.getByRole('region', { name: 'Télémétrie' });
    expect(within(tele).getByText('Posture :').parentElement).toHaveTextContent('Posture : —');
  });
});

describe('session and token', () => {
  it('opens the drawer at start with the token field, and closes it once the session is open', async () => {
    const user = userEvent.setup();
    render(<App createApi={vi.fn(() => fakeApi()) as never} />);
    const drawer = screen.getByRole('complementary', { name: 'Aide' });
    expect(within(drawer).getByLabelText("Jeton de l'utilisatrice")).toHaveAttribute(
      'type',
      'password',
    );
    await user.type(within(drawer).getByLabelText("Jeton de l'utilisatrice"), 'secret');
    await user.click(within(drawer).getByRole('button', { name: 'Ouvrir la session' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('keeps the token in memory only and empties the field', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { createApi } = await openSession(fakeApi());
    expect(createApi).toHaveBeenCalledWith(expect.any(String), 'secret');
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('secret');
    expect(window.location.href).not.toContain('secret');
    expect(screen.queryByLabelText("Jeton de l'utilisatrice")).not.toBeInTheDocument();
    setItem.mockRestore();
  });

  it('closing the session forgets the token and the robot data', async () => {
    const { user } = await openSession(fakeApi());
    await waitFor(() => expect(within(header()).getByText('Connecté')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Aide' }));
    await user.click(screen.getByRole('button', { name: 'Fermer la session' }));
    expect(screen.getByLabelText("Jeton de l'utilisatrice")).toHaveValue('');
    expect(within(header()).getByText('Non connecté')).toBeInTheDocument();
  });
});

describe('telemetry', () => {
  it('shows measures with their level, « — » for an absent one, and sends heartbeats', async () => {
    const api = fakeApi({ telemetry: vi.fn(async () => ({ ...TELE, batteryVoltage: 7.64 })) });
    await openSession(api);
    const tele = screen.getByRole('region', { name: 'Télémétrie' });
    await waitFor(() => expect(within(tele).getByText('7,6 V')).toBeInTheDocument());
    expect(within(tele).getByText(/Normal/)).toBeInTheDocument();
    // Température absente : « — » et aucun niveau.
    expect(within(tele).getAllByText('—').length).toBeGreaterThanOrEqual(1);
    expect(within(tele).queryByText(/Alerte/)).not.toBeInTheDocument();
    expect(screen.getByText('Vue 3D — posture : assis')).toBeInTheDocument();
    expect(api.heartbeat).toHaveBeenCalled();
  });

  it('flags a battery under the provisional threshold with text and a shape', async () => {
    const api = fakeApi({ telemetry: vi.fn(async () => ({ ...TELE, batteryVoltage: 6.9 })) });
    await openSession(api);
    const tele = screen.getByRole('region', { name: 'Télémétrie' });
    expect(await within(tele).findByText(/Alerte/)).toBeInTheDocument();
  });

  it('follows the posture reported by the robot', async () => {
    const api = fakeApi({ telemetry: vi.fn(async () => ({ ...TELE, posture: 'standing' })) });
    await openSession(api);
    expect(await screen.findByText('Vue 3D — posture : debout')).toBeInTheDocument();
  });
});

describe('lost link', () => {
  it('shows the lost state, hides stale values and opens the network assistant', async () => {
    const api = fakeApi({
      heartbeat: vi.fn(async () => {
        throw new ApiError('auth', AUTH, 401);
      }),
    });
    await openSession(api);
    expect(await within(header()).findByText('Liaison perdue')).toBeInTheDocument();
    expect(within(header()).getAllByText('—')).toHaveLength(1);
    const tele = screen.getByRole('region', { name: 'Télémétrie' });
    expect(within(tele).getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(
      screen.getByText("Liaison perdue : le robot s'est immobilisé assis", { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByText('Posture : assis — repli de sécurité')).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(AUTH)).length).toBeGreaterThan(0);
    const drawer = screen.getByRole('complementary', { name: 'Aide' });
    expect(within(drawer).getByText(/LIAISON PERDUE/)).toBeInTheDocument();
    // Commandes fermées.
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
  });
});

describe('header views', () => {
  it('has one « Aide » button, black while its drawer is open, and no « Maintenance » button', async () => {
    const user = userEvent.setup();
    noApp();
    expect(screen.queryByRole('button', { name: 'Maintenance' })).not.toBeInTheDocument();
    const ssh = screen.getByRole('button', { name: 'Aide' });
    expect(ssh).toHaveAttribute('aria-pressed', 'false');
    await user.click(ssh);
    expect(ssh).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('complementary')).toHaveLength(1);
    await user.click(ssh);
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(ssh).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('commands', () => {
  it('are closed before a session', () => {
    noApp();
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Avancer' })).toBeDisabled();
    expect(screen.getByText('Ouvrir une session pour commander.')).toBeInTheDocument();
  });

  it('limit the speed slider to 20–70', () => {
    noApp();
    const slider = screen.getByRole('slider');
    expect(slider).toHaveAttribute('min', '20');
    expect(slider).toHaveAttribute('max', '70');
  });

  it('send posture, walk and turn with the chosen speed', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Debout' }));
    await waitFor(() => expect(api.stand).toHaveBeenCalledWith(40));
    await user.click(screen.getByRole('button', { name: 'Assis' }));
    await waitFor(() => expect(api.sit).toHaveBeenCalledWith(40));
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('forward', 40));
    await user.click(screen.getByRole('button', { name: 'Reculer' }));
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('backward', 40));
    await user.click(screen.getByRole('button', { name: 'Gauche' }));
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('left', 40));
    await user.click(screen.getByRole('button', { name: 'Droite' }));
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('right', 40));
    expect(await screen.findByText('Tourner à droite : effectué.')).toBeInTheDocument();
  });

  it('answer the arrow keys when a key of the pad has the focus', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    screen.getByRole('button', { name: 'Avancer' }).focus();
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('left', 40));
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
  it('sits in the header and engages on Escape, which never releases it', async () => {
    const user = userEvent.setup();
    noApp();
    expect(header()).toContainElement(stopButton());
    await user.keyboard('{Escape}');
    expect(stopButton()).toHaveTextContent('Arrêt enclenché');
    await user.keyboard('{Escape}');
    expect(stopButton()).toHaveTextContent('Arrêt enclenché');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('has no single-character keyboard shortcut', async () => {
    const user = userEvent.setup();
    noApp();
    await user.keyboard('12 ');
    expect(stopButton()).toHaveTextContent("Arrêt d'urgence (Échap)");
  });

  it('is released only by « Relâcher… » then an explicit confirmation', async () => {
    const user = userEvent.setup();
    noApp();
    await user.click(stopButton());
    await user.click(screen.getByRole('button', { name: 'Relâcher…' }));
    const dialog = screen.getByRole('alertdialog', { name: /Relâcher l'arrêt d'urgence/ });
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Confirmer le relâchement' }));
    expect(stopButton()).toHaveTextContent("Arrêt d'urgence (Échap)");
  });

  it('keeps the stop engaged when the confirmation is cancelled or dismissed with Escape', async () => {
    const user = userEvent.setup();
    noApp();
    await user.click(stopButton());
    await user.click(screen.getByRole('button', { name: 'Relâcher…' }));
    await user.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Relâcher…' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(stopButton()).toHaveTextContent('Arrêt enclenché');
  });

  it('the Stop key of the pad engages the emergency stop', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: /^Stop/ }));
    await waitFor(() => expect(api.emergencyStop).toHaveBeenCalledTimes(1));
    expect(stopButton()).toHaveTextContent('Arrêt enclenché');
  });

  it('Escape sends the stop, closes the commands, and only the confirmation releases it', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await waitFor(() => expect(within(header()).getByText('Connecté')).toBeInTheDocument());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(api.emergencyStop).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(api.resetEmergencyStop).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Relâcher…' }));
    expect(api.resetEmergencyStop).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirmer le relâchement' }));
    await waitFor(() => expect(api.resetEmergencyStop).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(stopButton()).toHaveTextContent("Arrêt d'urgence (Échap)"));
  });

  it('keeps the stop engaged when the release fails', async () => {
    const api = fakeApi({
      resetEmergencyStop: vi.fn(async () => {
        throw new ApiError('auth', AUTH, 401);
      }),
    });
    const { user } = await openSession(api);
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Relâcher…' }));
    await user.click(screen.getByRole('button', { name: 'Confirmer le relâchement' }));
    expect(await screen.findAllByText(new RegExp(AUTH))).not.toHaveLength(0);
    expect(stopButton()).toHaveTextContent('Arrêt enclenché');
  });

  it('shows an engaged stop reported by the robot, in the header', async () => {
    const api = fakeApi({ telemetry: vi.fn(async () => ({ ...TELE, emergencyStopped: true })) });
    await openSession(api);
    await waitFor(() => expect(stopButton()).toHaveTextContent('Arrêt enclenché'));
    expect(header()).toContainElement(screen.getByRole('button', { name: 'Relâcher…' }));
  });
});

describe('camera feed', () => {
  it('loads nothing until the user clicks « Lancer le flux vidéo »', async () => {
    const user = userEvent.setup();
    noApp();
    const cam = screen.getByRole('region', { name: 'Flux caméra' });
    await user.click(within(cam).getByRole('button', { name: /Développer/ }));
    expect(within(cam).getByText('Flux non lancé')).toBeInTheDocument();
    expect(within(cam).getByText('Tunnel SSH requis')).toBeInTheDocument();
    expect(cam.querySelector('img')).toBeNull();
    await user.click(within(cam).getByRole('button', { name: 'Lancer le flux vidéo' }));
    expect(within(cam).getByText('Connexion en cours')).toBeInTheDocument();
    expect(cam.querySelector('img')).toHaveAttribute('src', 'http://127.0.0.1:9001/mjpg');
  });

  it('goes active on the first image, and can be stopped', async () => {
    const user = userEvent.setup();
    noApp();
    const cam = screen.getByRole('region', { name: 'Flux caméra' });
    await user.click(within(cam).getByRole('button', { name: /Développer/ }));
    await user.click(within(cam).getByRole('button', { name: 'Lancer le flux vidéo' }));
    const img = cam.querySelector('img')!;
    img.dispatchEvent(new Event('load'));
    await waitFor(() => expect(within(cam).queryByText('Connexion en cours')).toBeNull());
    expect(
      within(cam).getByRole('img', { name: 'Flux de la caméra du robot' }),
    ).toBeInTheDocument();
    await user.click(within(cam).getByRole('button', { name: 'Arrêter le flux' }));
    expect(cam.querySelector('img')).toBeNull();
  });

  it('reports an unavailable feed', async () => {
    const user = userEvent.setup();
    noApp();
    const cam = screen.getByRole('region', { name: 'Flux caméra' });
    await user.click(within(cam).getByRole('button', { name: /Développer/ }));
    await user.click(within(cam).getByRole('button', { name: 'Lancer le flux vidéo' }));
    cam.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(await within(cam).findByText('Flux indisponible')).toBeInTheDocument();
    expect(within(cam).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('network and SSH assistant', () => {
  const openDrawer = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Aide' }));
    return screen.getByRole('complementary', { name: 'Aide' });
  };

  const fill = async (
    user: ReturnType<typeof userEvent.setup>,
    drawer: HTMLElement,
    host = 'robot.local',
  ) => {
    await user.type(within(drawer).getByLabelText('Hostname'), host);
    await user.type(within(drawer).getByLabelText('Utilisateur'), 'pi');
  };

  it('builds the commands from the profile, with no password field', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    expect(within(drawer).getByText('ssh <utilisateur>@<hostname>')).toBeInTheDocument();
    await fill(user, drawer);
    expect(within(drawer).getAllByText('ssh pi@robot.local').length).toBeGreaterThan(0);
    expect(
      within(drawer).getByText('ssh -N -L 9001:127.0.0.1:9000 pi@robot.local'),
    ).toBeInTheDocument();
    expect(within(drawer).getByText(/Aucun mot de passe/)).toBeInTheDocument();
    expect(
      [...drawer.querySelectorAll('input[type="password"]')].every((i) => i.id === 'token'),
    ).toBe(true);
    // Profil sans secret, conservé dans le navigateur.
    expect(localStorage.getItem('piwee.help')).toContain('robot.local');
    expect(localStorage.getItem('piwee.help')).not.toMatch(/pass/i);
  });

  it('refuses characters that are unsafe in a terminal', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await fill(user, drawer, 'a;rm -rf');
    expect(within(drawer).getByText('ssh pi@<hostname>')).toBeInTheDocument();
    expect(within(drawer).getAllByText('▲ Valeur non admise.').length).toBeGreaterThan(0);
  });

  it('copies a command to the clipboard', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await fill(user, drawer);
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(within(drawer).getByRole('button', { name: 'Copier : Connexion SSH' }));
    expect(writeText).toHaveBeenCalledWith('ssh pi@robot.local');
    expect(
      await within(drawer).findByRole('button', { name: /Copier : Connexion SSH/ }),
    ).toHaveTextContent('Copié');
  });

  it('manages profiles: new, duplicate, two-step delete', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    const sel = within(drawer).getByLabelText('Profil actif') as HTMLSelectElement;
    expect(sel.options).toHaveLength(1);
    expect(within(drawer).getByRole('button', { name: 'Supprimer' })).toBeDisabled();
    await user.click(within(drawer).getByRole('button', { name: 'Nouveau' }));
    expect(sel.options).toHaveLength(2);
    await user.click(within(drawer).getByRole('button', { name: 'Dupliquer' }));
    expect(sel.options).toHaveLength(3);
    await user.click(within(drawer).getByRole('button', { name: 'Supprimer' }));
    expect(sel.options).toHaveLength(3);
    await user.click(within(drawer).getByRole('button', { name: 'Confirmer ?' }));
    expect(sel.options).toHaveLength(2);
  });

  it('« Tester la connexion » is closed without a session', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    expect(within(drawer).getByRole('button', { name: 'Tester la connexion' })).toBeDisabled();
  });

  it('« Tester la connexion » calls telemetry and shows the result', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    const drawer = await openDrawer(user);
    const telemetry = api.telemetry as unknown as { mock: { calls: unknown[] } };
    const calls = telemetry.mock.calls.length;
    await user.click(within(drawer).getByRole('button', { name: 'Tester la connexion' }));
    expect(await within(drawer).findByText(/Le robot répond/)).toBeInTheDocument();
    expect(telemetry.mock.calls.length).toBeGreaterThan(calls);
  });

  it('« Tester la connexion » shows the French error', async () => {
    const api = fakeApi({
      telemetry: vi.fn(async () => {
        throw new ApiError('auth', AUTH, 401);
      }),
    });
    const { user } = await openSession(api);
    const drawer = await openDrawer(user);
    await user.click(within(drawer).getByRole('button', { name: 'Tester la connexion' }));
    expect(await within(drawer).findByText(`▲ ${AUTH}`)).toBeInTheDocument();
  });

  it('closes with its button', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await user.click(within(drawer).getByRole('button', { name: "Fermer l'aide" }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});

describe('keyboard and 3D preview', () => {
  it('walks and turns with the arrow keys from anywhere in the page', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('forward', 40));
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('backward', 40));
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('left', 40));
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('right', 40));
  });

  it('has no step field: each order is a single step', () => {
    noApp();
    expect(screen.queryByLabelText('Nombre de pas')).not.toBeInTheDocument();
  });

  it('ignores the arrow keys in the speed slider', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowUp}');
    expect(api.walk).not.toHaveBeenCalled();
  });

  it('sends one order per key press: auto-repeat is ignored and nothing queues up', async () => {
    let release: () => void = () => {};
    const api = fakeApi({
      walk: vi.fn(() => new Promise((res) => (release = () => res({ id: 'mv-1' })))),
    });
    const { user } = await openSession(api);
    const down = (repeat: boolean) => fireEvent.keyDown(document.body, { key: 'ArrowUp', repeat });
    down(false);
    await waitFor(() => expect(api.walk).toHaveBeenCalledTimes(1));
    // Maintenue : répétitions automatiques, puis nouvelles pressions pendant l'envoi.
    down(true);
    down(true);
    down(false);
    down(false);
    expect(api.walk).toHaveBeenCalledTimes(1);
    release();
    await screen.findByText('Avancer : effectué.');
    down(true);
    expect(api.walk).toHaveBeenCalledTimes(1);
    down(false);
    await waitFor(() => expect(api.walk).toHaveBeenCalledTimes(2));
    void user;
  });

  it('answers Z, Q, S and D only while a button of the pad has the focus', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    // Hors du pavé : aucune lettre n'est un raccourci.
    await user.keyboard('zqsd');
    expect(api.walk).not.toHaveBeenCalled();
    expect(api.turn).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Avancer' }).focus();
    await user.keyboard('z');
    await waitFor(() => expect(api.walk).toHaveBeenLastCalledWith('forward', 40));
    await user.keyboard('s');
    await waitFor(() => expect(api.walk).toHaveBeenLastCalledWith('backward', 40));
    await user.keyboard('q');
    await waitFor(() => expect(api.turn).toHaveBeenLastCalledWith('left', 40));
    await user.keyboard('d');
    await waitFor(() => expect(api.turn).toHaveBeenLastCalledWith('right', 40));
    expect(api.walk).toHaveBeenCalledTimes(2);
    expect(api.turn).toHaveBeenCalledTimes(2);
  });

  it('gives the focus to the pad on a click, so the letters work where buttons keep no focus', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    // Clic sur un libellé du pavé (ni bouton ni champ) : le navigateur ne déplace aucun focus.
    await user.click(screen.getAllByText('Gauche', { selector: 'span.pl' })[0]);
    await user.keyboard('z');
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('forward', 40));
  });

  it('gives the focus back to the pad after a mouse click, so no button stays highlighted', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Reculer' }));
    await waitFor(() => expect(api.walk).toHaveBeenCalledWith('backward', 40));
    expect(screen.getByRole('button', { name: 'Reculer' })).not.toHaveFocus();
    expect(document.activeElement).toHaveClass('padgrid');
    await user.keyboard('s');
    await waitFor(() => expect(api.walk).toHaveBeenCalledTimes(2));
    expect(document.activeElement).toHaveClass('padgrid');
  });

  it('keeps the focus on a button activated from the keyboard', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    const forward = screen.getByRole('button', { name: 'Avancer' });
    forward.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(api.walk).toHaveBeenCalledTimes(1));
    expect(forward).toHaveFocus();
  });

  it('keeps the letters out of the speed slider and the page body', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    screen.getByRole('slider').focus();
    await user.keyboard('zqsd');
    await user.click(document.body);
    await user.keyboard('zqsd');
    expect(api.walk).not.toHaveBeenCalled();
    expect(api.turn).not.toHaveBeenCalled();
  });

  it('does not move the robot while the stop is engaged or the link is closed', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(api.emergencyStop).toHaveBeenCalled());
    await user.keyboard('{ArrowUp}');
    expect(api.walk).not.toHaveBeenCalled();
  });

  it('replays the order on the 3D view as a preview, then keeps the position as indicative', async () => {
    let release: () => void = () => {};
    const api = fakeApi({
      walk: vi.fn(() => new Promise((res) => (release = () => res({ id: 'mv-1' })))),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    expect(screen.getByText('Vue 3D — ordre en cours : avancer (aperçu)')).toBeInTheDocument();
    release();
    expect(await screen.findByText(/position indicative/)).toBeInTheDocument();
  });

  it('shows the standing order on the model, then the posture reported by the robot', async () => {
    let release: () => void = () => {};
    const api = fakeApi({
      stand: vi.fn(() => new Promise((res) => (release = () => res(undefined)))),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Debout' }));
    expect(
      screen.getByText('Vue 3D — ordre en cours : se mettre debout (aperçu)'),
    ).toBeInTheDocument();
    release();
    await waitFor(() => expect(screen.queryByText(/ordre en cours/)).not.toBeInTheDocument());
  });

  it('puts the model back when the robot refuses the order', async () => {
    const api = fakeApi({
      walk: vi.fn(async () => {
        throw new ApiError('estop', "Arrêt d'urgence enclenché.", 409);
      }),
    });
    const { user } = await openSession(api);
    await user.click(screen.getByRole('button', { name: 'Avancer' }));
    await screen.findByText("Arrêt d'urgence enclenché.");
    expect(screen.queryByText(/position indicative/)).not.toBeInTheDocument();
  });
});

describe('brand and camera size', () => {
  it('names the product PiWee with « Picrawler Control » under it', () => {
    noApp();
    const home = screen.getByRole('link', { name: 'PiWee, Picrawler Control : accueil' });
    expect(within(home).getByRole('img', { name: 'PiWee' })).toBeInTheDocument();
    expect(within(home).getByText('Picrawler Control')).toBeInTheDocument();
  });

  it('widens the camera column once the robot is connected', async () => {
    await openSession(fakeApi());
    await waitFor(() => expect(document.querySelector('.col-right')).toHaveClass('wide'));
  });
});

describe('maintenance', () => {
  it('shows « Redémarrer » and « Mettre à jour » greyed out: no route in the v1 API', async () => {
    const user = userEvent.setup();
    noApp();
    await user.click(screen.getByRole('button', { name: 'Aide' }));
    const drawer = screen.getByRole('complementary', { name: 'Aide' });
    for (const name of ['Redémarrer le robot', 'Mettre à jour le logiciel']) {
      const b = within(drawer).getByRole('button', { name });
      expect(b).toBeDisabled();
      expect(b).toHaveAccessibleDescription("Non disponible : pas encore de route dans l'API v1.");
    }
  });
});

describe('collapsible cards', () => {
  it('collapses and expands each card from its title, with ARIA, and stores nothing', async () => {
    const user = userEvent.setup();
    noApp();
    for (const name of ['Télémétrie', 'Commandes de déplacement']) {
      const card = screen.getByRole('region', { name });
      const toggle = within(card).getByRole('button', { name: `Réduire la carte ${name}` });
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      const body = document.getElementById(toggle.getAttribute('aria-controls')!)!;
      expect(body).toBeVisible();
      await user.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(body).not.toBeVisible();
      await user.click(toggle);
      expect(body).toBeVisible();
    }
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('starts with the camera card collapsed', () => {
    noApp();
    const cam = screen.getByRole('region', { name: 'Flux caméra' });
    const toggle = within(cam).getByRole('button', { name: 'Développer la carte Flux caméra' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Réduite : seuls le titre et la flèche restent visibles.
    expect(within(cam).getByText('Flux caméra')).toBeVisible();
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).not.toBeVisible();
    expect(within(cam).queryByRole('button', { name: 'Lancer le flux vidéo' })).toBeNull();
  });
});

describe('movable cards', () => {
  const ZONE = { left: 0, top: 0, right: 1000, bottom: 800 };
  const rect = (r: typeof ZONE) =>
    ({ ...r, x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }) as DOMRect;

  beforeEach(() => {
    // jsdom ne mesure rien : zone du studio de 1000 × 800, carte de 270 × 100 posée en (16, 16).
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return rect(this.classList.contains('studio') ? ZONE : { ...ZONE, right: 0, bottom: 0 });
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(270);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(16);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(16);
  });
  afterEach(() => vi.restoreAllMocks());

  const card = (name: string) => screen.getByRole('region', { name });
  const grip = (name: string) =>
    within(card(name)).getByRole('button', { name: new RegExp(`^${name} : déplacer`) });
  const at = (name: string) => {
    const [x = '0', y = '0'] = /translate\(([^)]*)\)/
      .exec(card(name).style.transform)![1]
      .split(',');
    return `${parseInt(x)},${parseInt(y)}`;
  };

  it('moves a card by 10 px, or 50 px with Shift, from the keyboard', async () => {
    const user = userEvent.setup();
    noApp();
    grip('Télémétrie').focus();
    await user.keyboard('{ArrowRight}');
    expect(at('Télémétrie')).toBe('10,0');
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(at('Télémétrie')).toBe('10,50');
    expect(at('Commandes de déplacement')).toBe('0,0');
  });

  it('does not drive the robot when the arrows move a card', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    render(<App createApi={() => api as never} />);
    await user.click(screen.getByRole('button', { name: "Fermer l'aide" }));
    grip('Télémétrie').focus();
    await user.keyboard('{ArrowUp}{ArrowLeft}');
    expect(api.walk).not.toHaveBeenCalled();
    expect(api.turn).not.toHaveBeenCalled();
  });

  it('never leaves the visible area, under the header', async () => {
    const user = userEvent.setup();
    noApp();
    grip('Flux caméra').focus();
    await user.keyboard('{Shift>}' + '{ArrowLeft}'.repeat(40) + '{/Shift}');
    expect(at('Flux caméra')).toBe('-16,0');
    await user.keyboard('{Shift>}' + '{ArrowDown}'.repeat(40) + '{/Shift}');
    expect(at('Flux caméra')).toBe('-16,684');
    await user.keyboard('{Shift>}' + '{ArrowRight}'.repeat(40) + '{/Shift}');
    expect(at('Flux caméra')).toBe('714,684');
    await user.keyboard('{Shift>}' + '{ArrowUp}'.repeat(40) + '{/Shift}');
    expect(at('Flux caméra')).toBe('714,-16');
  });

  it('moves a card by its title with the pointer, bounded, and stores nothing', () => {
    noApp();
    const handle = grip('Télémétrie');
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 50, clientY: 50, button: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 150, clientY: 90 });
    expect(at('Télémétrie')).toBe('100,40');
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 5000, clientY: 5000 });
    expect(at('Télémétrie')).toBe('714,684');
    fireEvent.pointerUp(handle, { pointerId: 1 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 0, clientY: 0 });
    expect(at('Télémétrie')).toBe('714,684');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('toggles from the arrow without starting a move', async () => {
    const user = userEvent.setup();
    noApp();
    const toggle = within(card('Télémétrie')).getByRole('button', {
      name: 'Réduire la carte Télémétrie',
    });
    await user.click(toggle);
    expect(
      within(card('Télémétrie')).getByRole('button', { name: 'Développer la carte Télémétrie' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(at('Télémétrie')).toBe('0,0');
  });
});

describe('3D scene size', () => {
  it('keeps the camera aspect ratio and the renderer in step with the canvas', async () => {
    const { fitToCanvas, observeSize } =
      await vi.importActual<typeof import('./scene/robotScene')>('./scene/robotScene');
    const THREE = await import('three');
    let notify: () => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          notify = cb;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const canvas = document.createElement('canvas');
    const size = { w: 800, h: 400 };
    Object.defineProperty(canvas, 'clientWidth', { get: () => size.w });
    Object.defineProperty(canvas, 'clientHeight', { get: () => size.h });
    const renderer = { setSize: vi.fn() };
    const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 100);
    const stop = observeSize(canvas, () => fitToCanvas(canvas, renderer, camera));
    size.w = 300;
    size.h = 600;
    notify();
    expect(camera.aspect).toBeCloseTo(0.5);
    expect(renderer.setSize).toHaveBeenLastCalledWith(300, 600, false);
    stop();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('3D scene lifetime', () => {
  const view = (telemetry: Telemetry) => ({
    telemetry,
    lost: false,
    order: null,
    placement: ORIGIN,
    expected: null,
  });

  it('is created once and not rebuilt when the telemetry changes', async () => {
    const { rerender, unmount } = render(<ModelPanel {...view(TELE)} />);
    await waitFor(() => expect(scene.created).toHaveBeenCalledTimes(1));
    for (let i = 0; i < 3; i++) {
      rerender(<ModelPanel {...view({ ...TELE, batteryVoltage: 7.5 + i / 10 })} />);
    }
    rerender(<ModelPanel {...view({ ...TELE, posture: 'standing' })} />);
    await waitFor(() => expect(scene.setState).toHaveBeenCalled());
    expect(scene.created).toHaveBeenCalledTimes(1);
    expect(scene.dispose).not.toHaveBeenCalled();
    unmount();
    expect(scene.dispose).toHaveBeenCalledTimes(1);
  });
});
