import { beforeEach, describe, expect, it } from 'vitest';
import {
  cameraUrl,
  DEFAULT_CONNECTION,
  loadConnection,
  saveConnection,
  sshCommands,
} from './connection';

beforeEach(() => localStorage.clear());

describe('connection', () => {
  const c = { ...DEFAULT_CONNECTION, host: 'robot.local', user: 'pi' };

  it('builds only the two documented commands', () => {
    expect(sshCommands(c)).toEqual({
      connect: 'ssh pi@robot.local',
      tunnel: 'ssh -N -L 9001:127.0.0.1:9000 pi@robot.local',
    });
  });
  it('builds nothing from empty or unsafe input', () => {
    expect(sshCommands(DEFAULT_CONNECTION)).toEqual({ connect: null, tunnel: null });
    expect(sshCommands({ ...c, host: 'x; reboot' }).connect).toBeNull();
    expect(sshCommands({ ...c, tunnelPort: '99999' })).toEqual({
      connect: 'ssh pi@robot.local',
      tunnel: null,
    });
  });
  it('points the feed at the local end of the tunnel, never at the Pi', () => {
    expect(cameraUrl(DEFAULT_CONNECTION)).toBe('http://127.0.0.1:9001/mjpg');
    expect(cameraUrl({ ...DEFAULT_CONNECTION, tunnelPort: 'x' })).toBeNull();
  });
  it('keeps host and ports only, no secret', () => {
    saveConnection(c);
    expect(Object.keys(JSON.parse(localStorage.getItem('piwee.connection')!)).sort()).toEqual([
      'cameraPort',
      'host',
      'tunnelPort',
      'user',
    ]);
    expect(loadConnection()).toEqual(c);
  });
});
