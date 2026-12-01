import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
    // Tells the worker which origin serves the API when it is not this site.
    const query = apiBase ? `?api=${encodeURIComponent(new URL(apiBase, location.href).origin)}` : '';
    void navigator.serviceWorker.register(`/sw.js${query}`).catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
