// Who gets the new first run (/brain/start). The extension opens /brain/guide#welcome when it's installed; with the
// `brain.onboard` switch (site/worker.js SWITCHES) on, that page hands over to /brain/start. Someone who just installed
// has no account, so the switch is read signed out too: then only "on for Everyone" counts.
// On staging and locally, `?onboard=1` turns it on for this tab without the switch, `?onboard=0` off.
import { testHost } from '../dash2/gate.ts';

function get(store: 'session' | 'local', k: string): string | null {
  try {
    return (store === 'session' ? sessionStorage : localStorage).getItem(k);
  } catch {
    return null;
  }
}
export function put(store: 'session' | 'local', k: string, v: string | null) {
  try {
    const s = store === 'session' ? sessionStorage : localStorage;
    if (v == null) s.removeItem(k);
    else s.setItem(k, v);
  } catch {
    /* this page only */
  }
}

/** Does this visitor get the first run (else today's How it works)? */
export async function wantsOnboard(): Promise<boolean> {
  if (testHost()) {
    const q = new URLSearchParams(location.search).get('onboard');
    if (q != null) put('session', 'cb-onboard', q === '0' ? '0' : '1');
    const tab = get('session', 'cb-onboard');
    if (tab) return tab === '1';
  }
  const token = get('local', 'cb-token') ?? '';
  try {
    const ctl = new AbortController();
    const stop = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch('/api/brain/flags', { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctl.signal });
    clearTimeout(stop);
    if (!res.ok) return false;
    const d = (await res.json()) as { flags?: string[] };
    return !!d.flags?.includes('brain.onboard');
  } catch {
    return false;
  }
}
