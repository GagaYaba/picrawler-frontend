import { useCallback, useRef, useState } from 'react';
import { ApiError, type RobotApi } from '../api/robotApi';

export type Outcome = { ok: boolean; text: string };

/**
 * Une commande à la fois : tant qu'une requête est en cours, les suivantes sont ignorées (le
 * robot n'exécute de toute façon qu'une commande à la fois). Aucune n'est rejouée : une marche
 * renvoyée ferait marcher le robot deux fois.
 */
export function useCommands(api: RobotApi | null) {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  /** Vrai tant qu'une commande est en cours : la suivante serait ignorée. */
  const busy = useCallback(() => running.current, []);

  /** Renvoie vrai si le robot a accepté l'ordre, faux s'il a échoué, `null` si ordre ignoré. */
  const run = useCallback(
    async (label: string, action: (api: RobotApi) => Promise<unknown>): Promise<boolean | null> => {
      if (!api || running.current) return null;
      running.current = true;
      setPending(true);
      setOutcome(null);
      try {
        await action(api);
        setOutcome({ ok: true, text: `${label} : effectué.` });
        return true;
      } catch (e) {
        setOutcome({
          ok: false,
          text: e instanceof ApiError ? e.message : 'Erreur inattendue. Réessayer.',
        });
        return false;
      } finally {
        running.current = false;
        setPending(false);
      }
    },
    [api],
  );

  const report = useCallback((text: string) => setOutcome({ ok: false, text }), []);

  return { pending, outcome, run, report, busy };
}
