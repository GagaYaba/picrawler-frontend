import { useState } from 'react';
import {
  activeProfile,
  blankProfile,
  isIp,
  isName,
  isPort,
  newId,
  type Connection,
  type Os,
  type Settings,
  type Target,
} from '../domain/connection';

const FIELDS: { key: keyof Connection; label: string; valid?: (v: string) => boolean }[] = [
  { key: 'user', label: 'Utilisateur', valid: isName },
  { key: 'host', label: 'Hostname', valid: isName },
  { key: 'ip', label: 'Adresse IP', valid: isIp },
  { key: 'sshPort', label: 'Port SSH', valid: isPort },
  { key: 'ssid', label: 'SSID Wi-Fi' },
  { key: 'service', label: 'Service systemd', valid: isName },
  { key: 'cameraPort', label: 'Port du flux sur la Pi', valid: isPort },
  { key: 'tunnelPort', label: 'Port local du tunnel', valid: isPort },
];

type Props = { settings: Settings; onSettings: (s: Settings) => void };

/** Profils de connexion (lieu ou robot), terminal du PC et cible SSH. Aucun mot de passe. */
export function ProfileForm({ settings, onSettings }: Props) {
  const [armed, setArmed] = useState(false);
  const active = activeProfile(settings);
  const set = (patch: Partial<Connection>) =>
    onSettings({
      ...settings,
      profiles: settings.profiles.map((p) => (p.id === active.id ? { ...p, ...patch } : p)),
    });
  const add = (p: Connection) =>
    onSettings({ ...settings, profiles: [...settings.profiles, p], active: p.id });
  const remove = () => {
    const profiles = settings.profiles.filter((p) => p.id !== active.id);
    onSettings({ ...settings, profiles, active: profiles[0].id });
  };

  return (
    <section aria-labelledby="prof-h">
      <h3 id="prof-h">Profil (lieu ou robot)</h3>
      <div className="row">
        <label htmlFor="prof-sel" className="sr">
          Profil actif
        </label>
        <select
          id="prof-sel"
          value={active.id}
          onChange={(e) => onSettings({ ...settings, active: e.target.value })}
        >
          {settings.profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || '(sans nom)'}
            </option>
          ))}
        </select>
        <button type="button" className="btn small" onClick={() => add(blankProfile())}>
          Nouveau
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => add({ ...active, id: newId(), name: `${active.name} (copie)` })}
        >
          Dupliquer
        </button>
        <button
          type="button"
          className={`btn small${armed ? ' primary' : ''}`}
          disabled={settings.profiles.length < 2}
          onBlur={() => setArmed(false)}
          onClick={() => {
            if (armed) remove();
            setArmed(!armed);
          }}
        >
          {armed ? 'Confirmer ?' : 'Supprimer'}
        </button>
      </div>
      <div className="fields">
        <div className="full">
          <label htmlFor="f-name">Nom du profil</label>
          <input id="f-name" value={active.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        {FIELDS.map(({ key, label, valid }) => {
          const bad = valid && active[key] !== '' && !valid(active[key]);
          return (
            <div key={key}>
              <label htmlFor={`f-${key}`}>{label}</label>
              <input
                id={`f-${key}`}
                value={active[key]}
                onChange={(e) => set({ [key]: e.target.value.trim() })}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={bad || undefined}
                aria-describedby={bad ? `f-${key}-err` : undefined}
              />
              {bad && <small id={`f-${key}-err`}>▲ Valeur non admise.</small>}
            </div>
          );
        })}
        <div>
          <label htmlFor="f-os">Terminal du PC</label>
          <select
            id="f-os"
            value={settings.os}
            onChange={(e) => onSettings({ ...settings, os: e.target.value as Os })}
          >
            <option value="ps">PowerShell</option>
            <option value="cmd">CMD</option>
            <option value="sh">Bash / Zsh</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-target">Cible SSH</label>
          <select
            id="f-target"
            value={settings.target}
            onChange={(e) => onSettings({ ...settings, target: e.target.value as Target })}
          >
            <option value="host">Hostname</option>
            <option value="ip">Adresse IP</option>
          </select>
        </div>
      </div>
      <p className="note">
        Aucun mot de passe (Wi-Fi ou SSH) n&apos;est demandé ni enregistré : il se saisit dans le
        terminal. Le profil reste dans ce navigateur.
      </p>
    </section>
  );
}
