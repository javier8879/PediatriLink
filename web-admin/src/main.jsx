import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminApp from './App.jsx';
import '@medicitas/shared/theme.css';

document.documentElement.dataset.app = 'admin';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>,
);
