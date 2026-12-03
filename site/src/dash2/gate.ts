// Which Dashboard a visitor gets. The new one (site/src/dash2/) shows for accounts with the `brain.dash2`
// switch (site/worker.js SWITCHES); everyone else keeps today's. On staging and locally, `?dash=2` turns it on
// for this tab without an account (for trying it signed out or with only the extension), `?dash=1` off.

/** Staging, or a copy running on this computer. */
export const testHost = () => /(^|\.)localhost$|^127\.0\.0\.1$|^\[::1\]$|(^|[.-])staging[.-]/.test(location.hostname);

function sessionGet(k: string): string | null {
  try {
    return sessionStorage.getItem(k);
  } catch {
    return null;
  }
}
function sessionSet(k: string, v: string | null) {
  try {
    if (v == null) sessionStorage.removeItem(k);
    else sessionStorage.setItem(k, v);
  } catch {
    /* this page only */
  }
}

export async function wantsNew(token: string): Promise<boolean> {
  if (testHost()) {
    const q = new URLSearchParams(location.search);
    if (q.get('dash') === '2' || q.has('fixture')) sessionSet('cb-dash', '2');
    else if (q.get('dash') === '1') sessionSet('cb-dash', '1');
    const tab = sessionGet('cb-dash');
    if (tab) return tab === '2';
  }
  if (!token) return false;
  try {
    const ctl = new AbortController();
    const stop = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch('/api/brain/flags', { headers: { Authorization: `Bearer ${token}` }, signal: ctl.signal });
    clearTimeout(stop);
    if (!res.ok) return false;
    const d = (await res.json()) as { flags?: string[] };
    return !!d.flags?.includes('brain.dash2');
  } catch {
    return false;
  }
}

/** Swap the page over: today's stylesheet out, the new one's in, then its script. */
export function loadNew() {
  document.querySelector('link[href="/brain/dashboard.css"]')?.remove();
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/brain/dash2.css';
  document.head.append(css);
  const js = document.createElement('script');
  js.src = '/brain/dash2.js';
  document.body.append(js);
}
