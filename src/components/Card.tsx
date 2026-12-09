import { useId } from 'react';

type Props = { title: string; className?: string; children: React.ReactNode };

/** Carte du studio : fenêtre fixe, titrée, posée sur la vue 3D. */
export function Card({ title, className = '', children }: Props) {
  const id = useId();
  return (
    <section className={`card ${className}`} aria-labelledby={id}>
      <h2 id={id} className="card-h">
        {title}
      </h2>
      {children}
    </section>
  );
}
