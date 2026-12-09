import { beforeEach, describe, expect, it } from 'vitest';
import { buildCtx, SECTIONS } from './commands';
import {
  blankProfile,
  cameraUrl,
  defaultSettings,
  isIp,
  loadSettings,
  saveSettings,
} from './connection';

beforeEach(() => localStorage.clear());

const profile = {
  ...blankProfile(),
  user: 'pi',
  host: 'robot',
  ip: '192.168.1.42',
  ssid: 'Maison',
};
const all = SECTIONS.flatMap((s) => s.commands);
const gen = (
  id: string,
  over = {},
  os: 'ps' | 'cmd' | 'sh' = 'ps',
  target: 'host' | 'ip' = 'host',
) => all.find((c) => c.id === id)!.gen(buildCtx({ ...profile, ...over }, target), os);

describe('commands', () => {
  it('has unique ids', () => {
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
  });
  it('builds the SSH commands from the profile and the chosen target', () => {
    expect(gen('ssh')).toBe('ssh pi@robot');
    expect(gen('ssh', {}, 'ps', 'ip')).toBe('ssh pi@192.168.1.42');
    expect(gen('ssh', { sshPort: '2222' })).toBe('ssh -p 2222 pi@robot');
  });
  it('keeps the camera tunnel documented in the README', () => {
    expect(gen('tunnel')).toBe('ssh -N -L 9001:127.0.0.1:9000 pi@robot');
  });
  it('leaves fields to fill when a value is empty or unsafe', () => {
    expect(gen('ssh', { user: '', host: '' })).toBe('ssh <utilisateur>@<hostname>');
    expect(gen('ssh', { host: 'x; reboot' })).toBe('ssh pi@<hostname>');
    expect(gen('wifi', { ssid: '' })).toBe('sudo nmcli connection up "<ssid>"');
  });
  it('quotes a risky network name', () => {
    expect(gen('wifi', { ssid: 'a"b' })).toBe(`sudo nmcli connection up 'a"b'`);
  });
  it('adapts to the terminal', () => {
    expect(gen('ping', {}, 'sh')).toBe('ping -c 4 robot');
    expect(gen('ping', {}, 'cmd')).toBe('ping -n 4 robot');
  });
});

describe('connection settings', () => {
  it('starts empty: nothing is invented', () => {
    const p = defaultSettings().profiles[0];
    expect([p.user, p.host, p.ip, p.ssid, p.service]).toEqual(['', '', '', '', '']);
  });
  it('points the feed at the local end of the tunnel, never at the Pi', () => {
    expect(cameraUrl(blankProfile())).toBe('http://127.0.0.1:9001/mjpg');
    expect(cameraUrl({ ...blankProfile(), tunnelPort: 'x' })).toBeNull();
  });
  it('validates an IPv4 address', () => {
    expect(isIp('192.168.1.42')).toBe(true);
    expect(isIp('192.168.1.256')).toBe(false);
  });
  it('stores profiles, never a password or a token', () => {
    const s = defaultSettings();
    s.profiles[0] = { ...s.profiles[0], user: 'pi', host: 'robot.local' };
    saveSettings(s);
    expect(localStorage.getItem('piwee.help')).not.toMatch(/pass|token|jeton/i);
    expect(loadSettings()).toEqual(s);
  });
  it('falls back to the defaults on unreadable storage', () => {
    localStorage.setItem('piwee.help', '{oops');
    expect(loadSettings().profiles).toHaveLength(1);
  });
});
