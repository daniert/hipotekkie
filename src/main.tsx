import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { useMortgageStore } from './store/mortgage-store';
import { readSharedInputs } from './utils/share';
import { registerWebMcp } from './webmcp';
import { readSharedHome } from './utils/scenarios';
import { isFramedByOtherSite } from './utils/framing';

// Runs before the first render, so forms mount with the shared data (and open the sections it uses).
function loadSharedLink() {
  const home = readSharedHome();
  const shared = home ? null : readSharedInputs();
  if (home) useMortgageStore.getState().importHomes([home]);
  else if (shared) {
    // A shared simulation is a new, unsaved one: it must not overwrite the active saved offer.
    useMortgageStore.setState({ activeHomeId: null, activeOfferId: null });
    useMortgageStore.getState().loadInputs(shared);
  }
  else return;
  history.replaceState(null, '', window.location.pathname + window.location.search);
}
if (isFramedByOtherSite()) {
  // Another site framed the app: show nothing to click on, only a way out.
  document.body.textContent = '';
  const a = Object.assign(document.createElement('a'), { href: window.location.href, target: '_top', rel: 'noopener', textContent: 'Abrir Hipotekkie en su propia página' });
  document.body.append(a);
  throw new Error('Hipotekkie no funciona dentro de otra web.');
}

loadSharedLink();
// A link pasted into a tab that already has the app open only changes the #fragment.
window.addEventListener('hashchange', loadSharedLink);
// Lets in-browser AI agents use the calculator (no-op without WebMCP support).
registerWebMcp();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
