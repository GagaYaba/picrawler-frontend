import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  fireEvent.click(screen.getByRole('button', { name: "Fermer l'assistant" }));
};
const header = () => screen.getByRole('banner');
const stopButton = () => screen.getByRole('button', { name: /Arrêt (d'urgence|enclenché)/ });

beforeEach(() => localStorage.clear());

describe('shell', () => {
  it('exposes skip links to the content and to the emergency stop', () => {
    noApp();
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('link', { name: /arrêt d'urgence/ })).toHaveAttribute('href', '#estop');
  });

  it('shows every block of the studio, with « — » and no simulated data before a session', () => {
    const createApi = vi.fn();
    render(<App createApi={createApi as never} />);
    fireEvent.click(screen.getByRole('button', { name: "Fermer l'assistant" }));
    expect(screen.getByRole('region', { name: 'Modèle 3D du PiCrawler' })).toBeInTheDocument();
    for (const name of [
      'Télémétrie',
      'Commandes de déplacement',
      'Flux caméra SSH',
      'Servomoteurs (4 pattes)',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(within(header()).getByText('Non connecté')).toBeInTheDocument();
    expect(within(header()).getAllByText('—')).toHaveLength(3); // pulsation, batterie, CPU
    expect(screen.getByText('Vue 3D — posture : —')).toBeInTheDocument();
    expect(createApi).not.toHaveBeenCalled();
  });

  it('has no « Saluer » control: the contract has no route for it', () => {
    noApp();
    expect(screen.queryByRole('button', { name: 'Saluer' })).not.toBeInTheDocument();
  });

  it('marks what the v1 contract cannot provide as « non mesuré » or unavailable', () => {
    noApp();
    const tele = screen.getByRole('region', { name: 'Télémétrie' });
    expect(within(tele).getByText('non mesuré')).toBeInTheDocument();
    const servos = screen.getByRole('region', { name: 'Servomoteurs (4 pattes)' });
    expect(within(servos).getAllByText('non mesuré')).toHaveLength(4);
    expect(within(servos).queryByText(/\bOK\b/)).not.toBeInTheDocument();
    const calib = within(servos).getByRole('button', { name: 'Calibration & Diagnostics' });
    expect(calib).toBeDisabled();
    expect(calib).toHaveAccessibleDescription("Non disponible dans l'API v1.");
  });
});

describe('session and token', () => {
  it('opens the drawer at start with the token field, and closes it once the session is open', async () => {
    const user = userEvent.setup();
    render(<App createApi={vi.fn(() => fakeApi()) as never} />);
    const drawer = screen.getByRole('complementary', { name: 'Assistant réseau & SSH' });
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
    await user.click(screen.getByRole('button', { name: 'Aide SSH' }));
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
    expect(within(header()).getByText('7,6 V')).toBeInTheDocument();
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
    expect(within(header()).getAllByText('—')).toHaveLength(3);
    expect(
      screen.getByText("Liaison perdue : le robot s'est immobilisé assis", { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByText('Posture : assis — repli de sécurité')).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(AUTH)).length).toBeGreaterThan(0);
    const drawer = screen.getByRole('complementary', { name: 'Assistant réseau & SSH' });
    expect(within(drawer).getByText(/LIAISON PERDUE/)).toBeInTheDocument();
    // Commandes fermées.
    expect(screen.getByRole('button', { name: 'Debout' })).toBeDisabled();
  });
});

describe('header views', () => {
  it('keeps the button of the open view pressed, and both open the same drawer', async () => {
    const user = userEvent.setup();
    noApp();
    const ssh = screen.getByRole('button', { name: 'Aide SSH' });
    const maint = screen.getByRole('button', { name: 'Maintenance' });
    expect(ssh).toHaveAttribute('aria-pressed', 'false');
    await user.click(ssh);
    expect(ssh).toHaveAttribute('aria-pressed', 'true');
    expect(maint).toHaveAttribute('aria-pressed', 'false');
    await user.click(maint);
    expect(maint).toHaveAttribute('aria-pressed', 'true');
    expect(ssh).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getAllByRole('complementary')).toHaveLength(1);
    await user.click(maint);
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(maint).toHaveAttribute('aria-pressed', 'false');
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

  it('answer the arrow keys when a key of the pad has the focus', async () => {
    const api = fakeApi();
    const { user } = await openSession(api);
    screen.getByRole('button', { name: 'Avancer' }).focus();
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(api.turn).toHaveBeenCalledWith('left', 2, 40));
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
    const cam = screen.getByRole('region', { name: 'Flux caméra SSH' });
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
    const cam = screen.getByRole('region', { name: 'Flux caméra SSH' });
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
    const cam = screen.getByRole('region', { name: 'Flux caméra SSH' });
    await user.click(within(cam).getByRole('button', { name: 'Lancer le flux vidéo' }));
    cam.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(await within(cam).findByText('Flux indisponible')).toBeInTheDocument();
    expect(within(cam).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});

describe('network and SSH assistant', () => {
  const openDrawer = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Aide SSH' }));
    return screen.getByRole('complementary', { name: 'Assistant réseau & SSH' });
  };

  it('builds the documented commands from what the user types, with no password field', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    expect(within(drawer).getByText('Saisir l’hôte et l’utilisateur')).toBeInTheDocument();
    await user.type(within(drawer).getByLabelText('Hôte du robot'), 'robot.local');
    await user.type(within(drawer).getByLabelText('Utilisateur'), 'pi');
    expect(within(drawer).getByText('ssh pi@robot.local')).toBeInTheDocument();
    expect(
      within(drawer).getByText('ssh -N -L 9001:127.0.0.1:9000 pi@robot.local'),
    ).toBeInTheDocument();
    expect(within(drawer).getByText("Aucun mot de passe n'est enregistré.")).toBeInTheDocument();
    expect(
      [...drawer.querySelectorAll('input[type="password"]')].every((i) => i.id === 'token'),
    ).toBe(true);
    // Hôte et utilisateur : sans secret, conservés ; rien d'autre.
    expect(localStorage.getItem('piwee.connection')).toContain('robot.local');
  });

  it('refuses characters that are unsafe in a terminal', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await user.type(within(drawer).getByLabelText('Hôte du robot'), 'a;rm -rf');
    await user.type(within(drawer).getByLabelText('Utilisateur'), 'pi');
    expect(within(drawer).getByText('Saisir l’hôte et l’utilisateur')).toBeInTheDocument();
    expect(within(drawer).getByText('▲ Caractères non admis.')).toBeInTheDocument();
  });

  it('copies a command to the clipboard', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await user.type(within(drawer).getByLabelText('Hôte du robot'), 'robot.local');
    await user.type(within(drawer).getByLabelText('Utilisateur'), 'pi');
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(within(drawer).getByRole('button', { name: 'Copier : Connexion SSH' }));
    expect(writeText).toHaveBeenCalledWith('ssh pi@robot.local');
    expect(await within(drawer).findByText('✓ Copié')).toBeInTheDocument();
  });

  it('switches between the three terminals with the arrow keys', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    const tabs = within(drawer).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['PowerShell', 'CMD', 'Bash']);
    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
  });

  it('does not claim the PC Wi-Fi is verified until the user confirms it', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    expect(within(drawer).getByText('Non vérifiable par le navigateur')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('checkbox'));
    expect(within(drawer).getByText('✓ Confirmé par l’utilisatrice')).toBeInTheDocument();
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

  it('maintenance needs two steps and its final action is unavailable in the v1 API', async () => {
    const user = userEvent.setup();
    noApp();
    await user.click(screen.getByRole('button', { name: 'Maintenance' }));
    const drawer = screen.getByRole('complementary', { name: 'Assistant réseau & SSH' });
    for (const [label, confirm] of [
      ['Redémarrer le robot', 'Confirmer le redémarrage'],
      ['Mettre à jour le logiciel', 'Confirmer la mise à jour'],
    ]) {
      await user.click(within(drawer).getByRole('button', { name: label }));
      const final = within(drawer).getByRole('button', { name: confirm });
      expect(final).toBeDisabled();
      await user.click(final);
      expect(final).toBeDisabled();
      expect(final).toHaveAccessibleDescription("Non disponible dans l'API v1.");
      await user.click(within(drawer).getAllByRole('button', { name: 'Annuler' })[0]);
    }
  });

  it('« Maintenance » scrolls the drawer only, never the page', async () => {
    const user = userEvent.setup();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    noApp();
    await user.click(screen.getByRole('button', { name: 'Maintenance' }));
    expect(screen.getByRole('complementary', { name: 'Assistant réseau & SSH' })).toBeVisible();
    expect(scrollIntoView).not.toHaveBeenCalled();
    // Le bandeau et l'arrêt d'urgence restent atteignables.
    expect(header()).toContainElement(stopButton());
  });

  it('closes with its button', async () => {
    const user = userEvent.setup();
    noApp();
    const drawer = await openDrawer(user);
    await user.click(within(drawer).getByRole('button', { name: "Fermer l'assistant" }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});
