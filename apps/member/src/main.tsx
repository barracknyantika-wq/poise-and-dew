import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadServices, type ServicesResult } from './app/services';
import './index.css';

function render(services: ServicesResult) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  );
}

async function start() {
  // The font switcher exists only in dev and the screenshot build; release builds strip this branch.
  if (import.meta.env.DEV || import.meta.env.VITE_CAPTURE === 'true') {
    await import('./app/fontSwitcher')
      .then(({ applyFontOption }) => applyFontOption())
      .catch(() => undefined);
  }
  render(await loadServices());
}

void start();
