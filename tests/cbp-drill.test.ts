// A leak he keeps failing (switch plus.drill): the trigger, the lesson, the spaced drill sessions, the exit, and the plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../site/src/cbp/engine.ts';

const HEAD = 'date\ttarget\tkind\tresult\tnote\n';
const D = 'Duration after the verb';
const row = (date: string, result: string, kind = 'leak', note = 'x', target = D) => `${date}\t${target}\t${kind}\t${result}\t${note}\n`;
/** Duration's real shape: 13 results, 9 passes (69%), then the Nov 26 fail. */
const HISTORY = row('2026-09-10', 'fail', 'leak', '兩個小時學了中文') + row('2026-09-19', 'pass', 'essay') + row('2026-09-21', 'fail', 'leak', '再一次給我們看 → 再給我們看一次')
  + row('2026-09-27', 'pass') + row('2026-09-28', 'pass', 'essay') + row('2026-09-30', 'pass') + row('2026-10-01', 'partial', 'leak', '每天都在圖書館五個多小時 (verb dropped → 每天都在圖書館待了五個多小時)')
  + row('2026-10-01', 'pass') + row('2026-10-04', 'pass', 'essay') + row('2026-11-02', 'fail', 'essay', 'DAY 56: 十分鐘過 → 過了十分鐘') + row('2026-11-03', 'pass', 'essay')
  + row('2026-11-07', 'pass', 'essay') + row('2026-11-18', 'pass', 'essay') + `2026-10-28\t${D}\tform\t-\t每天待了五個多小時 · 再給我們看一次\n`;
const TRIGGER = row('2026-11-26', 'fail', 'leak', '我在那邊3個小時讀中文的課本。 → 我昨天在圖書館念了三個小時的中文課本。 (15 s)');
const MD = '## 3 · Where he is\n\n### Leaks (attack these)\nEach is…\n1. **English word order**, his loudest leak.\n   - Companion before the verb: 跟她的朋友去半屏溪.\n   - Duration and frequency after the verb: 學了兩個小時的中文, 待了五個小時. ✗ 兩個小時學了中文\n2. **Completeness.** He drops half.\n\n### Watch list\n';
const files = (log: string) => new Map([[E.LOG, HEAD + log], [E.MEMORY, MD]]) as E.Files;
const state = (log: string) => E.drills(E.readLog(files(log))).get(D) ?? null;

test('D1: a fail after many results with a low pass rate opens the lesson; before DRILL_FROM it does not', () => {
  assert.equal(state(HISTORY), null);
  const d = state(HISTORY + TRIGGER)!;
  assert.equal(d.phase, 'lesson');
  assert.equal(d.since, '2026-11-26');
  assert.equal(d.items, E.DRILL.lessonItems);
  // the same pattern on Nov 20 (before the switch's start day) opens nothing
  assert.equal(state(HISTORY + row('2026-11-20', 'fail')), null);
  // a leak he mostly passes: one fail doesn't open it; a second miss in a row does
  const good = ['09-01', '09-05', '09-09', '09-13', '09-17', '09-21'].map((d) => row(`2026-${d}`, 'pass')).join('');
  assert.equal(state(good + row('2026-11-27', 'fail')), null);
  assert.equal(state(good + row('2026-11-26', 'partial') + row('2026-11-27', 'fail'))?.phase, 'lesson');
  // a word is never a leak
  const w = E.readLog(files(['2026-11-26', '2026-11-27'].map((d) => row(d, 'fail', 'old', 'x', '浪費')).join('')));
  assert.equal(E.drills(w).size, 0);
});

test('D2: the drill sessions come on lesson day +1, +3, +7, and a fail starts the gaps over', () => {
  const lesson = HISTORY + TRIGGER + row('2026-11-27', 'pass', 'drill') + row('2026-11-27', 'fail', 'drill');
  let d = state(lesson)!;
  assert.deepEqual([d.phase, d.lessonDay, d.due, d.items], ['drill', '2026-11-27', '2026-11-28', E.DRILL.firstItems]); // lesson-day fails don't count
  d = state(lesson + row('2026-11-28', 'pass', 'drill'))!;
  assert.deepEqual([d.due, d.items, d.held], ['2026-11-30', E.DRILL.laterItems, 1]);
  d = state(lesson + row('2026-11-28', 'pass', 'drill') + row('2026-11-30', 'pass', 'drill'))!;
  assert.equal(d.due, '2026-12-04');
  // a fail on Nov 30: the held days go, the next session is the day after
  d = state(lesson + row('2026-11-28', 'pass', 'drill') + row('2026-11-30', 'fail', 'drill'))!;
  assert.deepEqual([d.phase, d.due, d.held], ['drill', '2026-12-01', 0]);
  // an essay miss between sessions counts too
  d = state(lesson + row('2026-11-28', 'pass', 'drill') + row('2026-11-29', 'fail', 'essay'))!;
  assert.equal(d.due, '2026-11-30');
  // two failing days in a row: taught again
  d = state(lesson + row('2026-11-28', 'fail', 'drill') + row('2026-11-29', 'fail', 'drill'))!;
  assert.deepEqual([d.phase, d.since], ['lesson', '2026-11-29']);
});

test('D3: it leaves after three held days, one a drill session and one free production; then a new fail can reopen it', () => {
  const lesson = HISTORY + TRIGGER + row('2026-11-27', 'pass', 'drill');
  const forced = lesson + row('2026-11-28', 'pass', 'drill') + row('2026-11-30', 'pass', 'drill') + row('2026-12-04', 'pass', 'drill');
  assert.equal(state(forced)?.phase, 'drill'); // three held days, none of them his own free production
  assert.equal(state(forced + row('2026-12-05', 'pass', 'essay')), null); // an essay use: out
  const open = lesson + row('2026-11-28', 'pass', 'drill') + row('2026-11-30', 'pass', 'drill', 'open: 我游了一個小時的泳');
  assert.equal(state(open)?.held, 2);
  assert.equal(state(open + row('2026-12-04', 'pass', 'drill')), null); // the open answer was the free production
  // essays alone don't let it out: a drill session must hold too
  assert.equal(state(lesson + ['11-28', '11-29', '11-30'].map((d) => row(`2026-${d}`, 'pass', 'essay')).join(''))?.phase, 'drill');
  // out, then failed again: a fresh lesson
  assert.equal(state(open + row('2026-12-04', 'pass', 'drill') + row('2026-12-10', 'fail'))?.phase, 'lesson');
});

test('D4: drill rows never move the retest schedule; while drilled it is out of the retests', () => {
  const log = HISTORY + TRIGGER;
  const before = E.table(E.readLog(files(log))).find((x) => x.name === D)!;
  const after = E.table(E.readLog(files(log + row('2026-11-27', 'fail', 'drill') + row('2026-11-27', 'fail', 'drill') + row('2026-11-27', 'fail', 'drill'))))
    .find((x) => x.name === D)!;
  assert.deepEqual([after.due, after.fails, after.burst], [before.due, before.fails, before.burst]);
  const f = files(log);
  const on = E.planItems(f, '2026-11-30', { drill: true }), off = E.planItems(f, '2026-11-30');
  assert.ok(off.some((s) => s.what === 'retest' && s.target === D));
  assert.ok(!on.some((s) => s.what === 'retest' && s.target === D));
});

test('D5: the plan opens with the lesson and its drill items (the last one open), within the item budget', () => {
  const f = files(HISTORY + TRIGGER);
  const slots = E.planItems(f, '2026-11-26', { drill: true });
  assert.ok(slots.length <= E.TEST_ITEMS);
  assert.deepEqual(slots.slice(0, 6).map((s) => s.what), ['lesson', 'drill', 'drill', 'drill', 'drill', 'drill']);
  assert.deepEqual(slots.slice(1, 6).map((s) => !!s.open), [false, false, false, false, true]);
  assert.match(slots[0].note, /Duration and frequency after the verb: 學了兩個小時的中文/); // the rule from chinese.md
  assert.match(slots[0].note, /我在那邊3個小時讀中文的課本。 → 我昨天在圖書館念了三個小時的中文課本。/); // his own miss, newest first
  assert.match(slots[0].note, /每天都在圖書館五個多小時 → 每天都在圖書館待了五個多小時 /);
  assert.match(E.planText(f, '2026-11-26', slots, { drill: true }), /1\. lesson · kind lesson · target Duration after the verb · LESSON/);
  // a comeback leaves it out; so does a test without the switch
  assert.ok(!E.planItems(f, '2026-11-26', { drill: true, short: true }).some((s) => s.what === 'lesson'));
  assert.ok(!E.planItems(f, '2026-11-26').some((s) => s.what === 'lesson' || s.what === 'drill'));
  // a later session: due the day after tomorrow is not yet in tomorrow's test
  const g = files(HISTORY + TRIGGER + row('2026-11-27', 'pass', 'drill') + row('2026-11-28', 'pass', 'drill'));
  assert.equal(E.planItems(g, '2026-11-28', { drill: true }).filter((s) => s.what === 'drill').length, 0);
  assert.equal(E.planItems(g, '2026-11-29', { drill: true }).filter((s) => s.what === 'drill').length, E.DRILL.laterItems);
});

test('D6: a written test is checked against the lesson plan; code repairs pairs and the open item', () => {
  const f = files(HISTORY + TRIGGER);
  const slots = E.planItems(f, '2026-11-26', { drill: true });
  const lesson = { kind: 'lesson', target: D, label: 'How long goes after', rule: 'Say the action, then how long: 念了三個小時.', pull: 'English lets "for three hours" go first.', pairs: [['我在那邊3個小時讀', '念了三個小時'], ['編的句子', '新句子']] };
  const drill = (i: number) => ({ kind: 'drill', target: D, label: `d${i}`, ask: 'x', model: 'y', check: 'z' });
  const doc = { items: [lesson, ...[1, 2, 3, 4, 5].map(drill)] as Record<string, unknown>[] };
  E.drillRepair(f, doc);
  assert.equal((doc.items[0].pairs as unknown[]).length, 4); // an invented pair: his own misses instead
  assert.equal(doc.items[5].open, true);
  assert.deepEqual(E.testProblems(f, doc), []);
  const plan = slots.filter((s) => s.what === 'lesson' || s.what === 'drill');
  assert.deepEqual(E.planProblems(plan, doc), []);
  assert.match(E.planProblems(plan, { items: [...doc.items.slice(1), doc.items[0]] }).join(), /lesson must be the first/);
  assert.match(E.planProblems(plan, { items: doc.items.slice(0, 4) }).join(), /\(drill\) is missing/);
  assert.match(E.testProblems(f, { items: [{ ...lesson, pairs: [] }] }).join(), /3–4 pairs/);
  // a drill's open answer logs as free production
  const r = E.ingest(f, { id: 't', done: '2026-11-27', items: [{ ...drill(1), open: true, answer: '我游了一個小時的泳', result: 'pass', at: '2026-11-27' }, { ...lesson }] }, '2026-11-27');
  assert.deepEqual(r.open, []);
  assert.match(E.readLog(f).at(-1)!.note, /^open: 我游了一個小時的泳/);
  assert.equal(E.readLog(f).filter((x) => x.kind === 'lesson').length, 0);
});

test('D7: the essay job is told what is being drilled, only with the switch', () => {
  const f = files(HISTORY + TRIGGER);
  assert.equal(E.drillNote(f, false), '');
  assert.match(E.drillNote(f, true), /Being drilled now .*Duration after the verb/);
});
