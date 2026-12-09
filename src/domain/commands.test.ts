import { describe, expect, it } from 'vitest';
import { blankConnection } from './connection';
import { buildCtx, CATALOG, customItem, search, TABS } from './commands';

const p = { ...blankConnection(), user: 'pi', host: 'robot', ip: '192.168.1.42', ssid: 'Maison' };
const ctx = (over = {}) => buildCtx({ ...p, ...over }, 'host');
const all = TABS.flatMap(([k]) => CATALOG[k].flatMap((s) => s.entries)).filter((e) => 'gen' in e);
const find = (id: string) => all.find((e) => 'id' in e && e.id === id)!;
const gen = (id: string, os: 'ps' | 'cmd' | 'sh' = 'ps', c = ctx()) =>
  'gen' in find(id) ? (find(id) as { gen: (c: unknown, o: string) => string }).gen(c, os) : '';

describe('commands', () => {
  it('has unique ids', () => {
    const ids = all.map((e) => ('id' in e ? e.id : ''));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('builds the SSH commands from the profile', () => {
    expect(gen('ssh')).toBe('ssh pi@robot');
    expect(gen('ssh-local')).toBe('ssh pi@robot.local');
    expect(gen('ssh-ip')).toBe('ssh pi@192.168.1.42');
    expect(gen('ssh', 'ps', buildCtx(p, 'ip'))).toBe('ssh pi@192.168.1.42');
  });
  it('keeps the documented camera tunnel', () => {
    expect(gen('tunnel')).toBe('ssh -N -L 9001:127.0.0.1:9000 pi@robot');
  });
  it('adds the SSH port only when it is not 22', () => {
    expect(gen('ssh', 'ps', ctx({ sshPort: '2222' }))).toBe('ssh pi@robot -p 2222');
    expect(gen('scp-up', 'sh', ctx({ sshPort: '2222' }))).toContain('scp -P 2222');
  });
  it('leaves fields to fill when a value is empty or unsafe', () => {
    const empty = buildCtx(blankConnection(), 'host');
    expect(gen('ssh', 'ps', empty)).toBe('ssh <utilisateur>@<hostname>');
    expect(gen('ssh', 'ps', ctx({ host: 'x; reboot' }))).toBe('ssh pi@<hostname>');
    expect(gen('wifi', 'ps', empty)).toBe(
      'sudo nmcli dev wifi connect "<ssid>" password "<mot_de_passe>"',
    );
  });
  it('never puts a password in a command, and quotes a risky network name', () => {
    expect(gen('wifi')).toBe('sudo nmcli dev wifi connect "Maison" password "<mot_de_passe>"');
    expect(gen('wifi', 'ps', ctx({ ssid: 'a"b$c' }))).toContain("'a\"b$c'");
  });
  it('adapts to the terminal', () => {
    expect(gen('arp-169', 'sh')).toBe('arp -a | grep 169.254');
    expect(gen('arp-169', 'cmd')).toBe('arp -a | findstr 169.254');
    expect(gen('copy-id', 'sh')).toBe('ssh-copy-id pi@robot');
    expect(gen('copy-id', 'ps')).toContain('Get-Content');
  });
  it('replaces profile variables in a custom command', () => {
    const item = customItem({
      id: 'c',
      title: 'Logs',
      where: 'robot',
      cmd: 'ssh {{user}}@{{host}} {{x}}',
    });
    expect(item.gen(ctx(), 'ps')).toBe('ssh pi@robot {{x}}');
  });
  it('searches titles, descriptions and generated commands', () => {
    expect(search('tunnel', ctx(), 'ps', []).length).toBeGreaterThan(0);
    expect(search('192.168.1.42 ssh', ctx(), 'ps', []).map((i) => i.id)).toContain('ssh-ip');
    expect(search('zzzz', ctx(), 'ps', [])).toEqual([]);
    expect(search('   ', ctx(), 'ps', [])).toEqual([]);
  });
});
