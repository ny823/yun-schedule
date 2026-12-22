import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initFont, initTheme } from './theme';
import './styles.css';

initTheme();
initFont();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
