// Usage count for Ribbit Pond Analytics. When the app runs on ribbitpond.com
// (served at /wordlist-wonders/ through the webstore), each event is one small
// POST to the webstore's own /api/app-event: same origin, so nothing leaves the
// site, and github.io sends nothing. Event names and activity ids only, never a
// word list. The tab-session id is the webstore's shared rp-app-session key in
// sessionStorage, so the analytics page can count sessions.

import { useStore } from './store';

type Props = Record<string, string | number | boolean>;

function sessionId(): string | undefined {
  try {
    const key = 'rp-app-session';
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 36);
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

export function track(name: string, props?: Props): void {
  try {
    if (!/(^|\.)ribbitpond\.com$/.test(location.hostname)) return;
    const body = JSON.stringify({ name, props: props ?? {}, session: sessionId() });
    if (!navigator.sendBeacon?.('/api/app-event', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/app-event', { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* usage counts are optional */
  }
}

/** Logs the open, each activity picked, and each print. */
export function startUsage(): void {
  track('wordlist_open');
  useStore.subscribe((s, prev) => {
    if (s.displayMode !== prev.displayMode) track('wordlist_activity', { activity: s.displayMode });
  });
  window.addEventListener('beforeprint', () => track('wordlist_print', { activity: useStore.getState().displayMode }));
}
