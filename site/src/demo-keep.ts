// The demo's stamps, kept in this browser (no extension, no account): a visitor who stamps words on the home page or
// How it works finds them still colored on the next visit and on the other demo page. Behind the `brain.demo` switch
// (site/worker.js SWITCHES), read signed out too, so "on for Everyone" counts; on staging and locally it's on.
import type { Status } from '../../src/shared/types.ts';
import { testHost } from './dash2/gate.ts';

const KEY = 'cb-demo-stamps';
/** The switch, as last read: lets the colors show as the page draws, before the switch is asked again. */
const ON = 'cb-demo-keep';
const VERSION = 1;
const STATUSES = new Set<string>(['fresh', 'learning', 'known']);

function get(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function put(k: string, v: string | null) {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* kept for this page only */
  }
}

/** The kept stamps, oldest first, when the switch was on last time ([] otherwise or when unreadable). */
export function keptStamps(): [string, Status][] {
  if (!testHost() && get(ON) !== '1') return [];
  try {
    const d = JSON.parse(get(KEY) ?? 'null') as { v?: number; s?: unknown } | null;
    if (d?.v !== VERSION || !Array.isArray(d.s)) return [];
    return d.s.filter((x): x is [string, Status] => Array.isArray(x) && typeof x[0] === 'string' && STATUSES.has(x[1]));
  } catch {
    return [];
  }
}

let asked: Promise<boolean> | undefined;
/** Is keeping on? Asked once a page; the answer is remembered for the next page's first draw. */
export function keepOn(): Promise<boolean> {
  asked ??= (async () => {
    if (testHost()) return true;
    try {
      const token = get('cb-token') ?? '';
      const ctl = new AbortController();
      const stop = setTimeout(() => ctl.abort(), 2500);
      const res = await fetch('/api/brain/flags', { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctl.signal });
      clearTimeout(stop);
      if (!res.ok) return get(ON) === '1';
      const on = !!((await res.json()) as { flags?: string[] }).flags?.includes('brain.demo');
      put(ON, on ? '1' : null);
      if (!on) put(KEY, null);
      return on;
    } catch {
      return get(ON) === '1';
    }
  })();
  return asked;
}

/** Whether a page should ask: it has something kept, or a stamp was just made. */
export const hasKept = () => get(KEY) != null || get(ON) != null;

/** Keeps the stamps (oldest first), if the switch is on. */
export function keepStamps(stamps: Map<string, Status>): void {
  void keepOn().then((on) => on && put(KEY, JSON.stringify({ v: VERSION, s: [...stamps] })));
}
