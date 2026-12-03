import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { walk, blank, han, sentences, hold, type Day } from '../site/src/cbp/habit.ts';

// the board's grove.js, loaded as the page loads it
const ctx: { GROVE?: any } = {};
vm.runInNewContext(fs.readFileSync(new URL('../site/public/plus/board/js/grove.js', import.meta.url), 'utf8'), ctx);
// plain values out (the vm's arrays are from another realm, which deepEqual tells apart)
const V = (x: unknown) => JSON.parse(JSON.stringify(x));
const G = { level: (d: Day, s?: unknown): number => ctx.GROVE.level(d, s), month: (...a: unknown[]) => V(ctx.GROVE.month(...a)) };
const day = (o: Partial<Day>): Day => ({ ...blank(), ...o });
const essay = (t: string) => ({ chars: han(t), sent: sentences(t) });
const done = day({ rv: 20, ...essay('我今天去上課了。下課後去跑步。很累。') });

test('a tree grows only from days with something done', () => {
  // 2026-11-16 is a Monday: done, a rest (nothing), a miss (nothing), reviews only, a test day
  const days = { '2026-11-16': done, '2026-11-19': day({ rv: 12 }), '2026-11-20': day({ ...done, test: true }) };
  const w = walk(days, '2026-11-21');
  assert.equal(w.days['2026-11-17'].st, 'rest');
  const M = G.month(2026, 10, days, w.days, '2026-11-21');
  assert.deepEqual(M.lv.slice(15, 21), [2, 0, 0, 1, 3, 0], 'done, rest, miss, reviews only, done with a test, today with nothing yet');
  assert.deepEqual(M.lv.slice(21), Array(9).fill(null), 'days to come are nothing yet');
  assert.equal(G.month(2026, 10, {}, {}, '2026-11-30').fill, 0, 'a month with nothing grows nothing');
});

test('writing with no Chinese in it, or still being typed, grows nothing', () => {
  assert.equal(G.level(day(essay('test test, just English')), undefined), 0);
  const typing = hold(day(essay('我今天')), true, false);
  assert.equal(G.level(typing, undefined), 0, 'today counts once he leaves the box, as the habit does');
  assert.equal(G.level(hold(day(essay('我今天')), false, false), undefined), 1);
});

test('a month fills by what its days earned, never capped', () => {
  // his real September and October (production, Dec 3): 27 done + 1 partial of 30, 20 done + 5 partial of 31.
  // The old trees grew to full size at 80% of a month's essay days, so both stood at the same full height.
  const mk = (y: number, m: number, N: number, nDone: number, nSome: number) => {
    const days: Record<string, Day> = {}, st: Record<string, { st: string; deep: boolean }> = {};
    for (let i = 1; i <= N; i++) {
      const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      if (i <= nDone) { days[k] = done; st[k] = { st: 'done', deep: false }; }
      else if (i <= nDone + nSome) { days[k] = day({ rv: 5 }); st[k] = { st: 'partial', deep: false }; }
    }
    return G.month(y, m, days, st, '2026-12-03');
  };
  const sep = mk(2026, 8, 30, 27, 1), oct = mk(2026, 9, 31, 20, 5);
  assert.ok(sep.fill > oct.fill + 0.15, `September ${sep.fill.toFixed(2)} reads fuller than October ${oct.fill.toFixed(2)}`);
  assert.equal(mk(2026, 8, 30, 30, 0).fill, 1, 'only every day done fills it');
  assert.ok(mk(2026, 2, 31, 0, 31).fill < 0.4, 'reviews alone every day: a small tree, not a full one');
});
