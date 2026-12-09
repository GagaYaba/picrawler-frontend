import { useState } from 'react';
import type { Command, Ctx } from '../domain/commands';
import type { Os } from '../domain/connection';

const OS_NAME: Record<Os, string> = { ps: 'PowerShell', cmd: 'CMD', sh: 'Bash / Zsh' };

type Props = { command: Command; ctx: Ctx; os: Os };

/** Une commande à copier, avec où elle s'exécute et les champs restant à remplir. */
export function CommandCard({ command, ctx, os }: Props) {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const text = command.gen(ctx, os);
  const todo = [...new Set(text.match(/<[a-zé_]+>/g) ?? [])];
  const copy = () => {
    if (!navigator.clipboard) return setCopied('fail');
    navigator.clipboard.writeText(text).then(
      () => setCopied('ok'),
      () => setCopied('fail'),
    );
  };
  return (
    <article className="cmdcard">
      <div className="cmdcard-h">
        <h4>{command.title}</h4>
        <span className={`where ${command.where}`}>
          {command.where === 'robot' ? 'Robot (SSH)' : `PC hôte · ${OS_NAME[os]}`}
        </span>
      </div>
      <p className="d">{command.desc}</p>
      <div className="cmd-box">
        <pre>
          <code>{text}</code>
        </pre>
        <button
          type="button"
          className="btn small"
          aria-label={`Copier : ${command.title}`}
          onClick={copy}
        >
          {copied === 'ok' ? 'Copié' : 'Copier'}
        </button>
      </div>
      <span className="sr" role="status">
        {copied === 'ok' ? 'Copié' : copied === 'fail' ? 'Copie impossible' : ''}
      </span>
      {copied === 'fail' && <small>▲ Copie impossible : sélectionner la commande à la main.</small>}
      {todo.length > 0 && <small className="todo">À compléter : {todo.join(' ')}</small>}
    </article>
  );
}
