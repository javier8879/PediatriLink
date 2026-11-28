import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import { configureApi } from '@medicitas/shared/api.js';
import '@medicitas/shared/theme.css';

// Espacio de nombres propio: en produccion ambas apps comparten localStorage.
// VITE_API_URL permite fijar el servidor en el build (imprescindible en Android,
// donde la app se sirve en http://localhost y "/api" no apunta a la API).
configureApi({
  storageKey: 'medicitas.token.paciente',
  apiBase: import.meta.env.VITE_API_URL || '',
});

// El tema compartido cambia el acento segun la app (azul para paciente).
document.documentElement.dataset.app = 'paciente';

// HashRouter: funciona igual en dev, en produccion y dentro de un WebView
// de Android sin necesidad de reescrituras de servidor.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>,
);
