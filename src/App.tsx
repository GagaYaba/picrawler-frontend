import { useState } from 'react';
import { Brand } from './components/Brand';
import { EmergencyStop } from './components/EmergencyStop';
import { ModelPanel } from './components/ModelPanel';
import { StopContext } from './components/StopContext';

export function App() {
  const [estop, setEstop] = useState(false);
  const engage = () => setEstop(true);
  const reset = () => setEstop(false);

  return (
    <StopContext.Provider value={{ active: estop, engage, reset }}>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <a className="skip" href="#estop" style={{ left: 220 }}>
        Aller à l&apos;arrêt d&apos;urgence
      </a>
      <header className="top pad">
        <Brand />
      </header>
      <main id="main" className="pad" tabIndex={-1}>
        <ModelPanel />
      </main>
      <footer className="safety pad" aria-label="Sécurité">
        <div className="in">
          <EmergencyStop active={estop} onEngage={engage} onReset={reset} />
          <div className="sstate" role="status">
            {estop ? (
              <>
                <b>Arrêt actif.</b> Appuyer sur « Réarmer » pour reprendre.
              </>
            ) : (
              <>
                <b>Robot non connecté.</b>
                <small>Échap déclenche l&apos;arrêt d&apos;urgence.</small>
              </>
            )}
          </div>
        </div>
      </footer>
    </StopContext.Provider>
  );
}
