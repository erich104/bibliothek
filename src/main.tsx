import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyTheme, initThemeEffects, loadSavedTheme } from "./utils/theme";

applyTheme(loadSavedTheme());
initThemeEffects();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Service Worker nur in der veröffentlichten Version starten (nicht beim Entwickeln)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {
        // Ohne Service Worker läuft die App trotzdem
      });
  });
}