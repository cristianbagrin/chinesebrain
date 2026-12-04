// Where the list lives: the extension in this browser (through src/content/bridge.ts), the account
// on the server (cb.js's api), or, on staging and locally, a made-up list for trying the page.
import { addStamp } from '../../../src/shared/history.ts';
import type { PagePrefs } from '../../../src/shared/page-prefs.ts';
import type { LogEvent, SavedSentence, Status, WordRecord } from '../../../src/shared/types.ts';
import { chunks, resetChanges, storedRecord } from './model.ts';

export interface Data {
  words: WordRecord[];
  logs: LogEvent[];
  saved: Record<string, SavedSentence[]>;
}

export interface Source {
  kind: 'extension' | 'account' | 'fixture';
  /** The account it syncs with, if any. */
  email: string;
  sounds: boolean;
  /** The extension's settings this page may change (PAGE_PREFS), as they are now; absent without it (or an old one). */
  prefs?: Partial<PagePrefs>;
  setPrefs?(change: Partial<PagePrefs>): Promise<void>;
  /** Open the extension's Settings (the one place for them), when it can. */
  openSettings?(): Promise<void>;
  load(): Promise<Data>;
  setStatus(w: WordRecord, status: Status | null): Promise<void>;
  /** The record as stored (before a removal), for Undo. */
  stored(word: string): Promise<WordRecord | null>;
  restore(rec: WordRecord): Promise<void>;
  /** When "Download new" last ran; pass a time to move it. */
  mark(at?: number): Promise<number>;
  /** Needs the extension's dictionary (台北 → 臺北, readings, meanings). */
  importList?(items: { w: string; s: Status; t: number }[]): Promise<number>;
  /** Delete every word and saved sentence; `step` reports progress. Returns how many words went. */
  reset(step: (done: number, of: number) => void): Promise<number>;
  /** Undo a reset. */
  restoreAll(words: WordRecord[], saved: Record<string, SavedSentence[]>): Promise<void>;
}

// ---------- The extension ----------

let nextId = 1;
const waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
window.addEventListener('message', (e) => {
  const d = e.data as { cb?: string; id?: number; result?: unknown; error?: string } | undefined;
  if (e.source !== window || d?.cb !== 'res' || d.id == null) return;
  const w = waiting.get(d.id);
  waiting.delete(d.id);
  if (d.error) w?.fail(new Error(d.error));
  else w?.ok(d.result);
});
function ask<T>(msg: Record<string, unknown>): Promise<T> {
  return new Promise<T>((ok, fail) => {
    const id = nextId++;
    waiting.set(id, { ok: ok as (v: unknown) => void, fail });
    window.postMessage({ cb: 'req', id, msg }, location.origin);
  });
}

/** Is the extension here? Its content script marks the page a moment after it loads. */
export function extensionHere(ms = 900): Promise<boolean> {
  const there = () => !!document.documentElement.dataset.cbExt;
  if (there()) return Promise.resolve(true);
  return new Promise((ok) => {
    const done = (v: boolean) => {
      window.removeEventListener('message', on);
      clearTimeout(t);
      ok(v);
    };
    const on = (e: MessageEvent) => e.source === window && e.data?.cb === 'ready' && done(true);
    const t = setTimeout(() => done(there()), ms);
    window.addEventListener('message', on);
  });
}

/** Versions before the Reset message (1.9.x) answer this way. */
const OLD = 'Not something the page can ask for.';

export async function extensionSource(): Promise<Source> {
  const prefs = await ask<{ sounds: boolean; can?: string[]; now?: Partial<PagePrefs>; options?: boolean }>({ type: 'prefs' });
  // An extension that doesn't mark the page with its readings switch yet: as it is now (not live).
  const root = document.documentElement.dataset;
  if (!root.cbPinyin && typeof prefs.now?.pinyin === 'boolean') root.cbPinyin = String(prefs.now.pinyin);
  const acct = await ask<{ signedIn: boolean; email: string }>({ type: 'account' }).catch(() => ({ signedIn: false, email: '' }));
  const load = () => ask<Data>({ type: 'allData' }).then((d) => ({ words: d.words, logs: d.logs ?? [], saved: d.saved ?? {} }));
  const setStatus = (w: WordRecord, status: Status | null) => ask({ type: 'setStatus', word: w.w, status }).then(() => {});
  const importWords = (words: WordRecord[]) => ask<number>({ type: 'importWords', words: words.map(storedRecord), mode: 'merge' });
  return {
    kind: 'extension',
    email: acct.signedIn ? acct.email : '',
    sounds: prefs.sounds,
    prefs: prefs.now ? { ...prefs.now } : undefined,
    async setPrefs(this: Source, change: Partial<PagePrefs>) {
      await ask({ type: 'setPrefs', settings: change });
      Object.assign(this.prefs ?? {}, change);
      if (typeof change.sounds === 'boolean') this.sounds = change.sounds;
    },
    openSettings: prefs.options ? () => ask({ type: 'openOptions' }).then(() => {}) : undefined,
    load,
    setStatus,
    stored: (word) => ask<WordRecord | null>({ type: 'getWord', word }),
    restore: (rec) => importWords([rec]).then(() => {}),
    mark: (at) => ask<number>({ type: 'mark', at }),
    importList: (items) => ask<number>({ type: 'importList', items }),
    async reset(step) {
      try {
        const n = await ask<number>({ type: 'resetWords' });
        step(n, n);
        return n;
      } catch (e) {
        if ((e as Error).message !== OLD) throw e;
      }
      // An older extension: one word at a time (its sync still sends each deletion up).
      const { words } = await load();
      let done = 0;
      for (const w of words) {
        await setStatus(w, null);
        step(++done, words.length);
      }
      await ask({ type: 'mark', at: Date.now() });
      return words.length;
    },
    async restoreAll(words, saved) {
      try {
        await ask({ type: 'restoreList', words: words.map(storedRecord), saved });
      } catch (e) {
        if ((e as Error).message !== OLD) throw e;
        await ask({ type: 'importWords', words: words.map(storedRecord), mode: 'replace' });
      }
    },
  };
}

// ---------- The account ----------

declare const api: (path: string, body?: unknown) => Promise<{ seq: number; more: boolean; changes: { k: string; v: unknown; t: number }[]; email?: string }>;

export async function accountSource(): Promise<Source> {
  const me = await api('me');
  const words = new Map<string, WordRecord>();
  const saved = new Map<string, SavedSentence[]>();
  let seq = 0;
  const take = (changes: { k: string; v: unknown }[]) => {
    for (const c of changes) {
      const i = c.k.indexOf(':');
      const map = c.k.startsWith('w:') ? words : c.k.startsWith('sav:') ? saved : null;
      if (!map) continue;
      if (c.v == null) map.delete(c.k.slice(i + 1));
      else (map as Map<string, unknown>).set(c.k.slice(i + 1), c.v);
    }
  };
  const push = async (changes: { k: string; v: unknown; t: number }[]) => {
    for (let more = true; more; changes = []) {
      const res = await api('sync', { since: seq, changes });
      take(res.changes);
      seq = res.seq;
      more = res.more;
    }
  };
  const put = (rec: WordRecord | null, word: string) => {
    if (rec) words.set(word, rec);
    else words.delete(word);
    return push([{ k: `w:${word}`, v: rec, t: Date.now() }]);
  };
  return {
    kind: 'account',
    email: me.email ?? '',
    sounds: true,
    load: async () => {
      await push([]);
      return { words: [...words.values()].map((w) => ({ ...w, ctx: w.ctx ?? [], hist: w.hist ?? [] })), logs: [], saved: Object.fromEntries(saved) };
    },
    setStatus: (w, status) => {
      const old = words.get(w.w);
      const now = Date.now();
      return put(status && old ? { ...old, s: status, updated: now, hist: addStamp(old.hist ?? [], now, status) } : null, w.w);
    },
    stored: async (word) => words.get(word) ?? null,
    restore: (rec) => put({ ...storedRecord(rec), updated: Date.now() }, rec.w),
    mark: async (at) => {
      if (at != null) localStorage.setItem('cb-exported', String(at));
      return Number(localStorage.getItem('cb-exported')) || 0;
    },
    async reset(step) {
      await push([]);
      const keys = [...[...words.keys()].map((w) => `w:${w}`), ...[...saved.keys()].map((w) => `sav:${w}`)];
      const n = words.size;
      const t = Date.now();
      let done = 0;
      for (const part of chunks(resetChanges(keys, t), 500)) {
        await push(part);
        done += part.filter((c) => c.k.startsWith('w:')).length;
        step(done, n);
      }
      words.clear();
      saved.clear();
      localStorage.setItem('cb-exported', String(t));
      return n;
    },
    async restoreAll(list, sav) {
      const t = Date.now();
      // What this page sends doesn't come back from the server: keep it here too.
      for (const w of list) words.set(w.w, storedRecord(w));
      for (const [w, v] of Object.entries(sav)) saved.set(w, v);
      const changes = [...list.map((w) => ({ k: `w:${w.w}`, v: storedRecord(w) as unknown, t })), ...Object.entries(sav).map(([w, v]) => ({ k: `sav:${w}`, v: v as unknown, t }))];
      for (const part of chunks(changes, 300)) await push(part);
    },
  };
}

// ---------- A made-up list (staging and local only) ----------

export function fixtureSource(data: Data, kind: { email?: string; importable?: boolean } = {}): Source {
  let words = data.words.map((w) => ({ ...w }));
  let saved = { ...data.saved };
  let mark = 0;
  const pause = () => new Promise((r) => setTimeout(r, 120));
  // Standing in for the extension (unless it plays the account): its settings, as the bridge would show them.
  const ext = kind.importable !== false;
  if (ext) {
    document.documentElement.dataset.cbPron ||= 'zhuyin';
    document.documentElement.dataset.cbPinyin ||= 'true';
  }
  return {
    kind: 'fixture',
    email: kind.email ?? '',
    sounds: false,
    openSettings: ext ? async () => {} : undefined,
    prefs: ext ? { pron: document.documentElement.dataset.cbPron as PagePrefs['pron'], pinyin: true, translation: 'blur', pageColors: false, sounds: false } : undefined,
    setPrefs: ext
      ? async function (this: Source, change) {
          await pause();
          Object.assign(this.prefs!, change);
          if (change.pron) document.documentElement.dataset.cbPron = change.pron;
          if (typeof change.sounds === 'boolean') this.sounds = change.sounds;
        }
      : undefined,
    load: async () => ({ words: words.map((w) => ({ ...w })), logs: data.logs, saved }),
    async setStatus(w, status) {
      await pause();
      const now = Date.now();
      words = status
        ? words.map((x) => (x.w === w.w ? { ...x, s: status, updated: now, hist: addStamp(x.hist, now, status) } : x))
        : words.filter((x) => x.w !== w.w);
    },
    stored: async (word) => words.find((x) => x.w === word) ?? null,
    async restore(rec) {
      words = [...words.filter((x) => x.w !== rec.w), storedRecord(rec)];
    },
    mark: async (at) => (at != null ? (mark = at) : mark),
    importList: kind.importable === false ? undefined : async (items) => {
      const now = Date.now();
      for (const it of items) {
        const prev = words.find((x) => x.w === it.w);
        const rec: WordRecord = { ...(prev ?? { w: it.w, added: now, hist: [], looks: 0, ctx: [] }), s: it.s, updated: now } as WordRecord;
        rec.hist = [...(prev?.hist ?? []), { t: now, s: it.s }];
        words = [...words.filter((x) => x.w !== it.w), rec];
      }
      return items.length;
    },
    async reset(step) {
      const n = words.length;
      for (let i = 0; i <= 4; i++) {
        await pause();
        step(Math.round((n * i) / 4), n);
      }
      words = [];
      saved = {};
      mark = Date.now();
      return n;
    },
    async restoreAll(list, sav) {
      words = list.map(storedRecord);
      saved = sav;
    },
  };
}
