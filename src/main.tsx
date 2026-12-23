import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { releaseClickedRadios } from './components/activityKeys';
import { startUsage } from './usage';
import './index.css';

releaseClickedRadios();
startUsage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
