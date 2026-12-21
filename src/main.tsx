import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clear any legacy Service Worker / HTTP caches from older builds (keeps IndexedDB intact).
if (typeof window !== 'undefined') {
  const swCleanup = async () => {
    let hadLegacyWorker = false;
    if ('serviceWorker' in navigator) {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        if (registrations.length > 0) {
          hadLegacyWorker = true;
          await Promise.all(registrations.map((reg) => reg.unregister()));
        }
      } catch {
        // ignore in restricted iframes/webviews
      }
    }
    if ('caches' in window) {
      try {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      } catch {
        // ignore in restricted iframes/webviews
      }
    }
    if (hadLegacyWorker) {
      try {
        const guardKey = 'my-archive-sw-cleared';
        if (!window.sessionStorage.getItem(guardKey)) {
          window.sessionStorage.setItem(guardKey, '1');
          window.location.reload();
        }
      } catch {
        // ignore sessionStorage restrictions
      }
    }
  };
  void swCleanup();
}

createRoot(document.getElementById('root')!).render(<App />);
