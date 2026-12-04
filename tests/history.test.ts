import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addStamp, settledHistory, type Stamp } from '../src/shared/history.ts';

// A word's status history: flipping a word back and forth must not pile up (Chris, Dec 4).

const MIN = 60_000;
const DAY = 86_400_000;
const s = (t: number, st: Stamp['s']): Stamp => ({ t, s: st });

test('addStamp: a change within 10 minutes replaces the last one; landing back where it was removes both', () => {
  let h = [s(0, 'known')];
  h = addStamp(h, DAY, 'fresh');
  assert.deepEqual(h, [s(0, 'known'), s(DAY, 'fresh')]);
  h = addStamp(h, DAY + 2 * MIN, 'learning');
  assert.deepEqual(h, [s(0, 'known'), s(DAY + 2 * MIN, 'learning')]);
  h = addStamp(h, DAY + 3 * MIN, 'known'); // back to where it started: nothing new happened
  assert.deepEqual(h, [s(0, 'known')]);
  h = addStamp(h, DAY + 20 * MIN, 'fresh'); // 17 minutes after the last stamp still in the history
  h = addStamp(h, DAY + 40 * MIN, 'learning'); // 20 minutes later: a change of its own
  assert.deepEqual(h, [s(0, 'known'), s(DAY + 20 * MIN, 'fresh'), s(DAY + 40 * MIN, 'learning')]);
  assert.deepEqual(addStamp([], 5, 'fresh'), [s(5, 'fresh')]);
});

test('settledHistory: runs within 10 minutes show as the last one, repeats go', () => {
  // Known, Fresh, Known, Learning, Known, Fresh… all within minutes on one day
  const flips = [s(0, 'fresh'), s(DAY, 'known'), s(DAY + MIN, 'fresh'), s(DAY + 2 * MIN, 'known'), s(DAY + 3 * MIN, 'learning'), s(DAY + 4 * MIN, 'known'), s(DAY + 5 * MIN, 'fresh')];
  assert.deepEqual(settledHistory(flips), [s(0, 'fresh')]); // landed back on Fresh
  assert.deepEqual(settledHistory([...flips, s(DAY + 6 * MIN, 'known')]), [s(0, 'fresh'), s(DAY + 6 * MIN, 'known')]);
  assert.deepEqual(settledHistory([s(0, 'fresh'), s(DAY, 'learning'), s(2 * DAY, 'known')]), [s(0, 'fresh'), s(DAY, 'learning'), s(2 * DAY, 'known')]);
  assert.deepEqual(settledHistory([s(0, 'known'), s(DAY, 'known')]), [s(0, 'known')]);
  assert.deepEqual(settledHistory([]), []);
});

test('the extension store writes a settled history', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10 * DAY });
  const data = new Map<string, unknown>();
  (globalThis as Record<string, unknown>).browser = {
    storage: {
      local: {
        get: async (keys?: string[] | null) => Object.fromEntries([...data].filter(([k]) => keys == null || keys.includes(k)).map(([k, v]) => [k, structuredClone(v)])),
        getKeys: async () => [...data.keys()],
        set: async (items: Record<string, unknown>) => Object.entries(items).forEach(([k, v]) => data.set(k, structuredClone(v))),
        remove: async (k: string) => void data.delete(k),
      },
    },
  };
  const { Store } = await import('../src/background/store.ts');
  const store = new Store();
  await store.load();
  await store.setStatus('夜市', 'fresh');
  t.mock.timers.tick(DAY);
  for (const st of ['known', 'fresh', 'known', 'learning', 'known', 'fresh', 'known'] as const) {
    await store.setStatus('夜市', st);
    t.mock.timers.tick(MIN);
  }
  const rec = data.get('w:夜市') as { s: string; hist: Stamp[] };
  assert.equal(rec.s, 'known');
  assert.deepEqual(rec.hist.map((x) => x.s), ['fresh', 'known']);
  t.mock.timers.tick(DAY);
  await store.setStatus('夜市', 'learning');
  assert.deepEqual((data.get('w:夜市') as { hist: Stamp[] }).hist.map((x) => x.s), ['fresh', 'known', 'learning']);
  t.mock.timers.tick(MIN); // let the log flush
});
