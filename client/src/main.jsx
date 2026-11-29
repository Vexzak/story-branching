import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';

if ('caches' in window) {
  caches.delete('story-assets-v1').catch((error) => {
    console.warn('Could not remove the old story asset cache:', error.message);
  });
}

if ('serviceWorker' in navigator) {
  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const hasController = Boolean(navigator.serviceWorker.controller);
    if (hadController && hasController) {
      if (window.location.pathname.startsWith('/play/')) {
        window.sessionStorage.setItem('pending-sw-reload', '1');
      } else {
        window.location.reload();
      }
    }
    hadController = hasController;
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
