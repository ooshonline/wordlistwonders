import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { releaseClickedRadios } from './components/activityKeys';
import { readLink } from './linkSet';
import { useStore } from './store';
import { startUsage } from './usage';
import './index.css';

releaseClickedRadios();
startUsage();

// A link can bring its own word list (see linkSet.ts). The hash is cleared once
// read, so a refresh or a bookmark doesn't add the list again.
const linked = readLink(window.location.hash);
if (linked) {
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  useStore.getState().openLinked(linked);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
