// Who gets the new first run (/brain/start). The extension opens /brain/guide#welcome when it's installed; with the
// `brain.onboard` switch (site/worker.js SWITCHES) on, that page hands over to /brain/start. Someone who just installed
// has no account, so the switch is read signed out too: then only "on for Everyone" counts.
// On staging and locally, `?onboard=a|b|c` picks a look for this tab without the switch, `?onboard=0` turns it off.
import { testHost } from '../dash2/gate.ts';

export type Look = 'a' | 'b' | 'c';
export const LOOKS: { l: Look; name: string }[] = [
  { l: 'a', name: 'One step at a time' },
  { l: 'b', name: 'Checklist' },
  { l: 'c', name: 'Hints in place' },
];
const isLook = (v: string | null): v is Look => v === 'a' || v === 'b' || v === 'c';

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

/** The look this visitor gets, or null for today's How it works. */
export async function onboardLook(): Promise<Look | null> {
  if (testHost()) {
    const q = new URLSearchParams(location.search).get('onboard');
    if (q === '0') put('session', 'cb-onboard', '0');
    else if (isLook(q)) put('session', 'cb-onboard', q);
    const tab = get('session', 'cb-onboard');
    if (tab) return isLook(tab) ? tab : null;
  }
  const token = get('local', 'cb-token') ?? '';
  try {
    const ctl = new AbortController();
    const stop = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch('/api/brain/flags', { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctl.signal });
    clearTimeout(stop);
    if (!res.ok) return null;
    const d = (await res.json()) as { flags?: string[] };
    if (!d.flags?.includes('brain.onboard')) return null;
  } catch {
    return null;
  }
  // The picked look for everyone; staging remembers the last one tried.
  const tried = testHost() ? get('local', 'cb-onboard-look') : null;
  return isLook(tried) ? tried : 'a';
}
