import { SECTIONS, type Ctx } from '../domain/commands';
import type { Os } from '../domain/connection';
import { CommandCard } from './CommandCard';

type Props = { ctx: Ctx; os: Os };

/** Commandes utiles par section : connexion, Wi-Fi, diagnostic. */
export function CommandList({ ctx, os }: Props) {
  return (
    <section aria-labelledby="cmds-h">
      <h3 id="cmds-h">Commandes</h3>
      {SECTIONS.map((s) => (
        <div key={s.title}>
          <h5>{s.title}</h5>
          {s.commands.map((c) => (
            <CommandCard key={c.id} command={c} ctx={ctx} os={os} />
          ))}
        </div>
      ))}
    </section>
  );
}
