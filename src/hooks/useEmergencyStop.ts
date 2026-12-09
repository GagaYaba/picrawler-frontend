import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, type RobotApi } from '../api/robotApi';

/**
 * Arrêt d'urgence : verrou local (immédiat, même sans session) ou état relevé sur le robot.
 * L'enclencher n'attend rien. Le relâcher passe par une confirmation, et le verrou reste en
 * place si le robot refuse. Un arrêt enclenché avant la session est transmis dès qu'elle existe.
 */
export function useEmergencyStop(api: RobotApi | null, robotStopped: boolean) {
  const [latched, setLatched] = useState(false);
  const latchedRef = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const fail = useCallback((e: unknown) => {
    setMessage(e instanceof ApiError ? e.message : 'Erreur inattendue. Réessayer.');
  }, []);

  const engage = useCallback(() => {
    latchedRef.current = true;
    setLatched(true);
    setMessage(null);
    api?.emergencyStop().catch(fail);
  }, [api, fail]);

  useEffect(() => {
    if (api && latchedRef.current) api.emergencyStop().catch(fail);
  }, [api, fail]);

  const release = useCallback(async () => {
    setMessage(null);
    if (api) {
      try {
        await api.resetEmergencyStop();
      } catch (e) {
        return fail(e);
      }
    }
    latchedRef.current = false;
    setLatched(false);
    setConfirming(false);
  }, [api, fail]);

  return {
    active: latched || robotStopped,
    message,
    confirming,
    askRelease: () => setConfirming(true),
    cancelRelease: () => setConfirming(false),
    engage,
    release,
  };
}
