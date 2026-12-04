import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { bestStreak, boxSize, chunks, counts, dayOf, groupByWhen, headline, heat, levels, matches, resetChanges, sorted, stampedOn, storedRecord, streak, milestone } from '../site/src/dash2/model.ts';
import type { Status, WordRecord } from '../src/shared/types.ts';

// The new Dashboard (site/src/dash2/): its list logic, and a Reset end to end — the extension's store and sync
// (src/background) in two browsers, against the account service's real sync (site/worker.js) on SQLite.

const DAY = 86_400_000;
const rec = (w: string, s: Status, updated: number, extra: Partial<WordRecord> = {}): WordRecord => ({ w, s, added: updated, updated, hist: [{ t: updated, s }], looks: 0, ctx: [], ...extra });

test('search: characters, 台/臺, toneless pinyin, meanings, 注音', () => {
  const w = rec('臺北', 'known', 1, { p: 'táiběi', g: 'Taipei' });
  assert.ok(matches(w, '臺'));
  assert.ok(matches(w, '台北'));
  assert.ok(matches(w, 'taibei'));
  assert.ok(matches(w, 'TAI BEI'));
  assert.ok(matches(w, 'taipei'));
  assert.ok(!matches(w, 'tokyo'));
  assert.ok(matches(w, 'ㄊㄞ', () => 'ㄊㄞㄅㄟ'));
  assert.ok(!matches(w, 'ㄅㄚ', () => 'ㄊㄞㄅㄟ'));
  assert.ok(matches(rec('那', 'fresh', 1), '   '));
});

test('sorting: newest change first, a restamped word keeps its place, shortest first is by length', () => {
  const list = [rec('一', 'known', 1), rec('三個字', 'fresh', 3), rec('兩字', 'learning', 2)];
  assert.deepEqual(sorted(list, 'updated').map((w) => w.w), ['三個字', '兩字', '一']);
  // 一 was just restamped (updated now) but sits where it was until the filter changes.
  list[0].updated = 99;
  assert.deepEqual(sorted(list, 'updated', new Map([['一', 1]])).map((w) => w.w), ['三個字', '兩字', '一']);
  assert.deepEqual(sorted(list, 'stroke').map((w) => w.w), ['一', '兩字', '三個字']);
  assert.deepEqual(counts(list), { fresh: 1, learning: 1, known: 1, all: 3 });
});

test('best run and milestones', () => {
  const now = new Date(2026, 11, 3, 15).getTime();
  const at = (days: number[]) => [{ ...rec('a', 'fresh', now), hist: days.map((d) => ({ t: now - d * DAY, s: 'fresh' as Status })) }];
  assert.equal(bestStreak(at([0, 1, 5, 6, 7, 8])), 4);
  assert.equal(bestStreak(at([0, 0, 0])), 1);
  assert.equal(bestStreak([]), 0);
  assert.deepEqual(milestone(0), { got: 0, next: 10 });
  assert.deepEqual(milestone(100), { got: 100, next: 250 });
  assert.deepEqual(milestone(1234), { got: 1000, next: 1500 });
  assert.deepEqual(milestone(25000), { got: 20000, next: null });
});

test('heat and streak count every stamp by local day, today last', () => {
  const now = new Date(2026, 11, 3, 15).getTime();
  const words = [
    { ...rec('a', 'fresh', now), hist: [{ t: now, s: 'fresh' as Status }, { t: now - DAY, s: 'known' as Status }] },
    { ...rec('b', 'fresh', now - 2 * DAY), hist: [{ t: now - 2 * DAY, s: 'fresh' as Status }, { t: now - 9 * DAY, s: 'fresh' as Status }] },
  ];
  assert.deepEqual(heat(words, 4, now), [0, 1, 1, 1]);
  assert.equal(streak(words, now), 3);
  // Nothing yet today: yesterday's run still counts.
  assert.equal(streak(words, now + DAY), 3);
  assert.equal(streak(words, now + 2 * DAY), 0);
  assert.equal(streak([], now), 0);
  assert.deepEqual(levels([0, 1, 1, 5, 20]), [0, 1, 1, 3, 4]);
  assert.deepEqual(levels([0, 0]), [0, 0]);
});

test('squares shrink for long words; groups by day; chunks', () => {
  assert.equal(boxSize(1), 56);
  assert.ok(boxSize(4) < boxSize(3) && boxSize(8) < boxSize(5));
  const now = new Date(2026, 11, 3, 15).getTime();
  const g = groupByWhen([rec('a', 'fresh', now), rec('b', 'fresh', now - DAY), rec('c', 'fresh', now - 3 * DAY), rec('d', 'fresh', now - 40 * DAY)], now);
  assert.deepEqual(g.map((x) => x.label), ['Today', 'Yesterday', 'This week', 'October']);
  // the same group keeps its key from render to render (the rail jumps by it); last year's months say the year
  assert.deepEqual(g.map((x) => x.key), ['today', 'yesterday', 'week', 'm2026-9']);
  assert.deepEqual(groupByWhen([rec('e', 'fresh', new Date(2025, 10, 5).getTime())], now).map((x) => x.label), ['November 2025']);
  assert.deepEqual(chunks([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(storedRecord({ ...rec('a', 'fresh', 1), syl: ['a'] }).syl, undefined);
});

test('the cover’s one number: words known, or all words before the first; a heatmap day finds its words', () => {
  assert.deepEqual(headline({ fresh: 297, learning: 402, known: 1797, all: 2496 }), { n: 1797, what: 'known', got: 1500, next: 2000 });
  assert.deepEqual(headline({ fresh: 12, learning: 0, known: 0, all: 12 }), { n: 12, what: 'words', got: 10, next: 50 });
  const now = new Date(2026, 11, 3, 15).getTime();
  const w = { ...rec('好', 'known', now), hist: [{ t: now - 3 * DAY, s: 'fresh' as Status }, { t: now, s: 'known' as Status }] };
  assert.ok(stampedOn(w, dayOf(now)));
  assert.ok(stampedOn(w, dayOf(now - 3 * DAY)));
  assert.ok(!stampedOn(w, dayOf(now - DAY)));
});

test('a Reset is a deletion per word and saved sentence, all at one time, nothing else', () => {
  assert.deepEqual(resetChanges(['w:好', 'sav:好', 'settings', 'exh:好', 'log:2026-12-03'], 5), [
    { k: 'w:好', v: null, t: 5 },
    { k: 'sav:好', v: null, t: 5 },
  ]);
});

// ---------- End to end: two browsers, one account ----------

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } } export class WorkerEntrypoint { constructor(ctx, env) { this.ctx = ctx; this.env = env; } } export const waitUntil = () => {};', shortCircuit: true };
    }
    return next(specifier, context);
  },
});

function sqlStorage() {
  const db = new DatabaseSync(':memory:');
  const cursor = (rows: Record<string, unknown>[]) => ({
    toArray: () => rows,
    one: () => rows[0],
    [Symbol.iterator]: () => rows[Symbol.iterator](),
  });
  return {
    exec(query: string, ...args: unknown[]) {
      if (!args.length && query.trim().replace(/;\s*$/, '').includes(';')) {
        db.exec(query);
        return cursor([]);
      }
      const st = db.prepare(query);
      if (/^\s*(SELECT|PRAGMA)/i.test(query)) return cursor(st.all(...(args as never[])) as Record<string, unknown>[]);
      st.run(...(args as never[]));
      return cursor([]);
    },
  };
}

type Listener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;
/** One browser: its storage.local (with change events, as the real one), alarms, and the extension's API calls. */
function fakeBrowser(initial: Record<string, unknown> = {}) {
  const data = new Map<string, unknown>(Object.entries(structuredClone(initial)));
  const listeners: Listener[] = [];
  const fire = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>) => {
    if (Object.keys(changes).length) queueMicrotask(() => listeners.forEach((l) => l(changes, 'local')));
  };
  const local = {
    async get(keys?: string | string[] | null) {
      const list = keys == null ? [...data.keys()] : typeof keys === 'string' ? [keys] : keys;
      return Object.fromEntries(list.filter((k) => data.has(k)).map((k) => [k, structuredClone(data.get(k))]));
    },
    async getKeys() {
      return [...data.keys()];
    },
    async set(items: Record<string, unknown>) {
      const ch: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const [k, v] of Object.entries(items)) {
        ch[k] = { oldValue: data.get(k), newValue: structuredClone(v) };
        data.set(k, structuredClone(v));
      }
      fire(ch);
    },
    async remove(keys: string | string[]) {
      const ch: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const k of typeof keys === 'string' ? [keys] : keys) {
        if (!data.has(k)) continue;
        ch[k] = { oldValue: data.get(k) };
        data.delete(k);
      }
      fire(ch);
    },
  };
  return {
    data,
    api: {
      storage: { local, onChanged: { addListener: (l: Listener) => listeners.push(l) } },
      alarms: { onAlarm: { addListener() {} }, get: async () => ({}), create() {} },
    },
  };
}

test('Reset end to end: the list goes from every browser, an old copy sent later does not bring it back, new stamps still sync', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // sync's 4-second debounce: the test calls now() itself
  (globalThis as Record<string, unknown>).__SITE__ = 'https://site.test';
  const { Account } = (await import(new URL('../site/worker.js', import.meta.url).href)) as { Account: new (ctx: unknown, env: unknown) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const { Store } = await import('../src/background/store.ts');
  const { Sync } = await import('../src/background/sync.ts');

  const env = { DIRECTORY: { idFromName: () => 'all', get: () => ({ seen() {}, remove() {} }) } };
  const account = new Account({ id: { toString: () => 'acct1' }, storage: { sql: sqlStorage(), deleteAll: async () => {} } }, env);
  const { token } = await account.signup('ana@example.com', 'a test password');

  // Every browser's fetch goes to the account; the browser calling is the one whose `browser` is set.
  (globalThis as Record<string, unknown>).fetch = async (url: string, init: { body?: string; headers?: Record<string, string> }) => {
    const path = new URL(url).pathname.slice(5);
    const body = init.body ? JSON.parse(init.body) : {};
    const secret = (init.headers?.Authorization ?? '').replace('Bearer ', '').split('.')[1];
    const out = path === 'login' ? await account.login(body.password, body.email) : path === 'sync' ? await account.call(secret, 'sync', body.since, body.changes, '') : {};
    return { ok: !out?.fail, json: async () => (out?.fail ? { error: out.fail.message, code: out.fail.code } : out) };
  };
  const settle = async () => {
    for (let i = 0; i < 5; i++) await new Promise<void>((r) => queueMicrotask(r));
  };
  const open = async (initial: Record<string, unknown>) => {
    const b = fakeBrowser(initial);
    (globalThis as Record<string, unknown>).browser = b.api;
    const store = new Store();
    await store.load();
    const sync = new Sync(() => {});
    await settle();
    return { b, store, sync };
  };
  const use = (x: { b: ReturnType<typeof fakeBrowser> }) => {
    (globalThis as Record<string, unknown>).browser = x.b.api;
  };
  const words = (x: { b: ReturnType<typeof fakeBrowser> }) => [...x.b.data.keys()].filter((k) => /^(w|sav):/.test(k)).sort();
  const run = async (x: { b: ReturnType<typeof fakeBrowser>; sync: InstanceType<typeof Sync> }) => {
    use(x);
    await settle();
    await x.sync.now();
    await settle();
  };
  const signedIn = { acct: { email: 'ana@example.com', token, seq: 0 } };

  // Browser A stamps three words and saves a sentence; browser B gets them.
  const a = await open(signedIn);
  await a.store.setStatus('夜市', 'fresh');
  await a.store.setStatus('捷運', 'known');
  await a.store.setStatus('方便', 'learning');
  await a.b.api.storage.local.set({ 'sav:夜市': [{ zh: '夜市很熱鬧。', en: 'Lively.', at: 1 }], 'log:2026-12-03': [{ at: 1, k: 'watch' }] });
  await run(a);
  const b = await open(signedIn);
  await run(b);
  assert.deepEqual(words(b), ['sav:夜市', 'w:捷運', 'w:夜市', 'w:方便'].sort());
  // A third browser, signed out, keeps an old copy of 夜市 (it will sign in later).
  const oldCopy = structuredClone(a.b.data.get('w:夜市')) as WordRecord;

  // Reset in A: everything goes there at once, the logs stay.
  use(a);
  assert.equal(await a.store.reset(), 3);
  assert.equal(a.store.words.size, 0);
  await run(a);
  assert.deepEqual(words(a), []);
  assert.ok(a.b.data.has('log:2026-12-03'));
  // B follows on its next sync.
  await run(b);
  assert.deepEqual(words(b), []);
  // The account has nothing left to give a new browser.
  const fresh = await open(signedIn);
  await run(fresh);
  assert.deepEqual(words(fresh), []);

  // The signed-out browser signs in with its old copy: the reset is newer, so the copy goes, and doesn't come back.
  t.mock.timers.tick(5); // a later moment than the reset
  const c = await open({ 'w:夜市': oldCopy });
  use(c);
  await c.sync.signIn('ana@example.com', 'a test password', false);
  await settle();
  assert.deepEqual(words(c), []);
  await run(b);
  assert.deepEqual(words(b), []);

  // A new stamp after the reset syncs as usual.
  use(b);
  await b.store.load();
  await b.store.setStatus('夜市', 'learning');
  await run(b);
  await run(a);
  assert.deepEqual(words(a), ['w:夜市']);
  assert.equal((a.b.data.get('w:夜市') as WordRecord).s, 'learning');
});

test('Reset from the account (no extension): one deletion per item, in chunks the server takes', async () => {
  const { Account } = (await import(new URL('../site/worker.js', import.meta.url).href)) as { Account: new (ctx: unknown, env: unknown) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const env = { DIRECTORY: { idFromName: () => 'all', get: () => ({ seen() {}, remove() {} }) } };
  const account = new Account({ id: { toString: () => 'acct2' }, storage: { sql: sqlStorage(), deleteAll: async () => {} } }, env);
  const { token } = await account.signup('bo@example.com', 'a test password');
  const secret = token.split('.')[1];
  const many = Array.from({ length: 1234 }, (_, i) => ({ k: `w:字${i}`, v: rec(`字${i}`, 'known', 1000 + i), t: 1000 + i }));
  for (const part of chunks(many, 500)) await account.call(secret, 'sync', 0, part, '');
  const t = Date.now();
  for (const part of chunks(resetChanges(many.map((c) => c.k), t), 500)) await account.call(secret, 'sync', 0, part, '');
  // An older copy of one word, sent after the reset, loses to it.
  await account.call(secret, 'sync', 0, [{ k: 'w:字7', v: rec('字7', 'fresh', t - 10), t: t - 10 }], '');
  const me = await account.call(secret, 'me');
  assert.equal(me.words, 0);
});
