import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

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
    <App />
  </StrictMode>
);
