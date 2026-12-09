import { beforeEach, describe, expect, it } from 'vitest';
import {
  blankConnection,
  cameraUrl,
  DEFAULT_CONNECTION,
  defaultSettings,
  isIp,
  loadSettings,
  saveSettings,
} from './connection';

beforeEach(() => localStorage.clear());

describe('connection', () => {
  it('starts empty: nothing is invented', () => {
    const p = defaultSettings().profiles[0];
    expect([p.user, p.host, p.ip, p.ssid, p.service]).toEqual(['', '', '', '', '']);
    expect([p.sshPort, p.tunnelPort, p.cameraPort, p.apiPort]).toEqual([
      '22',
      '9001',
      '9000',
      '8000',
    ]);
  });
  it('points the feed at the local end of the tunnel, never at the Pi', () => {
    expect(cameraUrl(DEFAULT_CONNECTION)).toBe('http://127.0.0.1:9001/mjpg');
    expect(cameraUrl({ ...DEFAULT_CONNECTION, tunnelPort: 'x' })).toBeNull();
  });
  it('validates an IPv4 address', () => {
    expect(isIp('192.168.1.42')).toBe(true);
    expect(isIp('192.168.1.256')).toBe(false);
    expect(isIp('a.b.c.d')).toBe(false);
  });
  it('stores profiles and commands, never a password or a token', () => {
    const s = defaultSettings();
    s.profiles[0] = { ...s.profiles[0], user: 'pi', host: 'robot.local', ssid: 'Maison' };
    s.custom = [{ id: 'c1', title: 'Logs', where: 'robot', cmd: 'journalctl -n 5' }];
    saveSettings(s);
    const stored = localStorage.getItem('piwee.help')!;
    expect(stored).not.toMatch(/pass|token|jeton/i);
    expect(loadSettings()).toEqual(s);
  });
  it('falls back to the defaults on unreadable storage', () => {
    localStorage.setItem('piwee.help', '{oops');
    expect(loadSettings().profiles).toHaveLength(1);
  });
  it('takes over the former single connection as the first profile', () => {
    localStorage.setItem(
      'piwee.connection',
      JSON.stringify({ host: 'robot.local', user: 'pi', tunnelPort: '9001', cameraPort: '9000' }),
    );
    const s = loadSettings();
    expect(s.profiles[0]).toMatchObject({ name: 'Maison', host: 'robot.local', user: 'pi' });
  });
  it('gives each new profile its own id', () => {
    expect(blankConnection().id).not.toBe(blankConnection().id);
  });
});
