import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// The font switcher exists only in dev and the screenshot build; release builds strip this branch.
if (import.meta.env.DEV || import.meta.env.VITE_CAPTURE === 'true') {
  import('./app/fontSwitcher')
    .then(({ applyFontOption }) => applyFontOption())
    .catch(() => undefined)
    .finally(render);
} else {
  render();
}
