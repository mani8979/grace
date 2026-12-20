import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { attemptSafeChunkReload } from './utils/chunkRecovery';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  attemptSafeChunkReload();
});

const googleFontsLink = document.getElementById('google-fonts-css') as HTMLLinkElement | null;
if (googleFontsLink && googleFontsLink.media === 'print') {
  const activateFonts = () => {
    googleFontsLink.media = 'all';
  };
  if (googleFontsLink.sheet) {
    activateFonts();
  } else {
    googleFontsLink.addEventListener('load', activateFonts, { once: true });
    window.setTimeout(activateFonts, 3500);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);
