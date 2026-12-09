import { useId, useState } from 'react';

type Props = {
  title: string;
  className?: string;
  /** Carte réduite au départ. L'état reste en mémoire : rien n'est stocké. */
  startCollapsed?: boolean;
  children: React.ReactNode;
};

/** Carte du studio : fenêtre titrée, posée sur la vue 3D, que le titre réduit ou développe. */
export function Card({ title, className = '', startCollapsed = false, children }: Props) {
  const id = useId();
  const bodyId = `${id}-body`;
  const [open, setOpen] = useState(!startCollapsed);
  return (
    <section className={`card${open ? '' : ' collapsed'} ${className}`} aria-labelledby={id}>
      <h2 className="card-h">
        <button
          type="button"
          className="card-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
        >
          <span id={id}>{title}</span>
          <small>{open ? 'Réduire' : 'Développer'}</small>
        </button>
      </h2>
      <div id={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
