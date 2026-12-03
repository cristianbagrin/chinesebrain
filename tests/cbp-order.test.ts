// Order it (switch plus.play): which leaks it targets, the item checks, the accepted orders, the deal, the grading,
// and that it never moves a retest. Plus the beaten-retest stamp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../site/src/cbp/engine.ts';

const HEAD = 'date\ttarget\tkind\tresult\tnote\n';
const DUR = 'Duration after the verb', COMP = 'Companion before the verb', TIME = 'Time before the verb';
const row = (date: string, target: string, result: string, kind = 'leak', note = 'x') => `${date}\t${target}\t${kind}\t${result}\t${note}\n`;
const MD = '## 3 · Where he is\n\n### Leaks (attack these)\nEach is…\n1. **English word order**, his loudest leak.\n   - Companion before the verb: 跟她的朋友去半屏溪. ✗ 去半屏溪跟她的朋友\n   - Duration and frequency after the verb: 學了兩個小時的中文, 待了五個小時. ✗ 兩個小時學了中文\n   - Time-when before the verb: 平日去九份. ✗ 去九份其他天\n2. **Completeness.** He drops half.\n\n### Watch list\n';
const KW = '我\tK\t2026-09-01\n昨天\tK\t2026-09-01\n圖書館\tK\t2026-09-01\n念\tK\t2026-09-01\n三\tK\t2026-09-01\n個\tK\t2026-09-01\n小時\tK\t2026-09-01\n的\tK\t2026-09-01\n中文\tK\t2026-09-01\n課本\tK\t2026-09-01\n在\tK\t2026-09-01\n了\tK\t2026-09-01\n';
const files = (log: string) => new Map([[E.LOG, HEAD + log], [E.MEMORY, MD], [E.KW, KW]]) as E.Files;
// Duration: failed on Nov 26 (a retest due Nov 29); Companion: passed last; Time: missed last; 又: a leak, not about order
const LOG = row('2026-11-20', COMP, 'pass') + row('2026-11-21', TIME, 'pass') + row('2026-11-24', TIME, 'partial', 'essay')
  + row('2026-11-26', DUR, 'fail', 'leak', '我在那邊3個小時讀中文的課本。 → 我昨天在圖書館念了三個小時的中文課本。') + row('2026-11-26', '又 for a past repeat', 'fail')
  + `2026-11-26\t${DUR}\tform\t-\t念了三個小時的書\n`;
const ITEM = () => ({
  label: 'Library day', kind: 'order', target: DUR, ask: 'Tell Eileen you studied Chinese at the library for three hours yesterday.',
  tiles: ['我', '昨天', '在圖書館', '念了', '三個小時', '中文課本。'], also: [['我', '在圖書館', '昨天', '念了', '三個小時', '中文課本'], ['我', '昨天', '念了']],
  explain: 'How long goes after the verb: 念了三個小時的書.',
});

test('O1: Order it targets word-order leaks only, a due retest first, then a recent miss; never in a comeback or with the switch off', () => {
  const f = files(LOG);
  assert.deepEqual(E.orderTargets(f, '2026-11-29'), [DUR, TIME]); // Duration due Nov 29; Time missed last; 又 never
  assert.deepEqual(E.orderTargets(f, '2026-11-29', { n: 3 }), [DUR, TIME, COMP]);
  // the one he had in Order it most recently goes behind an equal one
  const g = files(LOG + row('2026-11-27', TIME, 'pass', 'order') + row('2026-11-27', COMP, 'fail'));
  assert.deepEqual(E.orderTargets(g, '2026-11-29'), [DUR, COMP]);
  const on = E.planItems(f, '2026-11-29', { play: true });
  const orders = on.filter((s) => s.what === 'order');
  assert.deepEqual(orders.map((s) => [s.kind, s.target, s.mode]), [['order', DUR, 'order'], ['order', TIME, 'order']]);
  assert.deepEqual(on.slice(-2), orders); // the quick round closes the test, on top of the ten
  assert.match(orders[0].note, /念了三個小時的書/); // its right form
  assert.match(orders[0].note, /兩個小時學了中文|學了兩個小時的中文/); // the pattern from chinese.md
  assert.match(orders[0].note, /我在那邊3個小時讀中文的課本/); // his own miss
  assert.equal(E.planItems(f, '2026-11-29').filter((s) => s.what === 'order').length, 0);
  assert.equal(E.planItems(f, '2026-11-29', { play: true, short: true }).filter((s) => s.what === 'order').length, 0);
  assert.match(E.planText(f, '2026-11-29', on, { play: true }), /ORDER: kind order/);
  // a written test without its order item is caught like any plan line
  assert.ok(E.planProblems(orders, { items: [] }).some((p) => p.includes(DUR)));
  assert.deepEqual(E.planProblems(orders, { items: [{ kind: 'order', target: DUR }, { kind: 'order', target: TIME }] }), []);
  assert.ok(E.planProblems(orders, { items: [{ kind: 'leak', target: DUR }, { kind: 'order', target: TIME }] }).length);
});

test('O2: repair cleans the tiles, rebuilds the model, keeps only real other orders, adds the subject/time swap, deals and sets the clock', () => {
  const doc = { items: [ITEM()] };
  const said = E.orderRepair(doc);
  const it = doc.items[0] as Record<string, any>;
  assert.deepEqual(it.tiles, ['我', '昨天', '在圖書館', '念了', '三個小時', '中文課本']);
  assert.equal(it.model, '我昨天在圖書館念了三個小時中文課本。');
  assert.deepEqual(it.also, [['我', '在圖書館', '昨天', '念了', '三個小時', '中文課本']]); // the short one isn't the same tiles
  assert.match(said.join(), /1 other order/);
  assert.equal(it.accept.length, 3); // the right one, the writer's other, and 昨天我…
  assert.ok(it.accept.some((a: string[]) => a.join('') === '昨天我在圖書館念了三個小時中文課本'));
  assert.equal(it.clock, E.ORDER.clock);
  assert.deepEqual([...it.deal].sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(E.testProblems(files(LOG), doc), []);
  // a question keeps its question mark
  const q = { items: [{ ...ITEM(), tiles: ['你', '要不要', '跟我', '去夜市'], model: '你要不要跟我去夜市？' }] };
  E.orderRepair(q);
  assert.equal(q.items[0].model, '你要不要跟我去夜市？');
  // with no model, a last tile ending in 嗎 makes it a question
  const m = { items: [{ ...ITEM(), tiles: ['你', '明天', '可以', '在台大門口', '等我嗎'], model: undefined }] };
  E.orderRepair(m);
  assert.equal(m.items[0].model, '你明天可以在台大門口等我嗎？');
});

test('O3: grading accepts every listed order and only those', () => {
  const doc = { items: [ITEM()] };
  E.orderRepair(doc);
  const acc = (doc.items[0] as Record<string, any>).accept as string[][];
  assert.equal(E.orderGrade(acc, ['我', '昨天', '在圖書館', '念了', '三個小時', '中文課本']), 'pass');
  assert.equal(E.orderGrade(acc, ['昨天', '我', '在圖書館', '念了', '三個小時', '中文課本']), 'pass');
  assert.equal(E.orderGrade(acc, ['我', '在圖書館', '昨天', '念了', '三個小時', '中文課本']), 'pass');
  // English order: how long before the verb
  assert.equal(E.orderGrade(acc, ['我', '昨天', '在圖書館', '三個小時', '念了', '中文課本']), 'fail');
  assert.equal(E.orderGrade(acc, ['我', '昨天', '在圖書館', '念了', '三個小時的']), 'fail');
  // the swap is only for a bare subject and a when-word at the start
  assert.equal(E.orderAccepts(['我們', '跟Eileen', '去', '夜市']).length, 1);
  assert.equal(E.orderAccepts(['禮拜六', '我', '跟Eileen', '去夜市']).length, 2);
  assert.equal(E.orderAccepts(['我室友', '昨天', '在家', '睡了', '十個小時']).length, 2);
  assert.equal(E.orderAccepts(['Eileen', '下午', '在河邊', '騎', '腳踏車']).length, 2);
  assert.equal(E.orderAccepts(['我媽媽', '每個禮拜六早上', '在', '傳統市場', '買菜']).length, 2);
  assert.equal(E.orderAccepts(['我室友的貓', '昨天', '在家', '睡了', '十個小時']).length, 1);
});

test('O4: the deal is never an accepted order, is a full shuffle, and is the same every time', () => {
  for (const tiles of [['我', '昨天', '在圖書館', '念了', '三個小時', '中文課本'], ['我', '要先', '寫完', '作業'], ['他', '跟同事', '去', '吃午餐', '了']]) {
    const acc = E.orderAccepts(tiles, [[...tiles].reverse()]);
    const d = E.orderDeal(tiles, acc);
    assert.deepEqual([...d].sort(), [...tiles.keys()]);
    assert.equal(E.orderGrade(acc, d.map((i) => tiles[i])), 'fail');
    assert.deepEqual(E.orderDeal(tiles, acc), d);
    assert.ok(d.filter((v, i) => v === i).length <= 1, `${tiles.join('')}: few tiles left in place`);
  }
});

test('O5: the item checks: tile count and size, loose words, Chinese in the ask, explain, too many right orders', () => {
  const check = (patch: Record<string, unknown>) => {
    const doc = { items: [{ ...ITEM(), ...patch }] };
    E.orderRepair(doc);
    return E.testProblems(files(LOG), doc).join(' | ');
  };
  assert.match(check({ tiles: ['我', '念了', '三個小時', '書'] }), /5–7 tiles/);
  assert.match(check({ tiles: ['我', '昨天', '在圖書館', '念了', '三', '個', '小', '時'] }), /5–7 tiles/);
  assert.match(check({ tiles: ['我昨天在國立臺灣大學', '念了', '書', '很久', '了'] }), /too long/);
  assert.match(check({ tiles: ['我', '也', '念了', '三個小時', '書'] }), /也 alone can sit/);
  assert.match(check({ tiles: ['我', '昨天', '念了', '三個小時的', '書'] }), /三個小時的: 的 at the edge/);
  assert.match(check({ tiles: ['我', '昨天', '煮了', '三個小時', '的湯'] }), /的湯: 的 at the edge/);
  assert.match(check({ tiles: ['你', '明天', '可以', '在台大門口', '等我嗎'] }), /等我嗎 goes on a tile of its own/);
  // the leak's own word may stand alone (要先: 先 is the point)
  assert.doesNotMatch(check({ target: '跟 / 先 after the modal', tiles: ['我', '要', '先', '寫完', '作業'] }), /alone can sit/);
  assert.match(check({ ask: '跟 Eileen 說…' }), /English, no Chinese/);
  assert.match(check({ explain: '' }), /needs explain/);
  const swaps = [['昨天', '我', '在圖書館', '念了', '三個小時', '中文課本'], ['我', '在圖書館', '昨天', '念了', '三個小時', '中文課本'], ['在圖書館', '我', '昨天', '念了', '三個小時', '中文課本'], ['在圖書館', '昨天', '我', '念了', '三個小時', '中文課本']];
  assert.match(check({ also: swaps }), /too many right orders/);
  // the last try leaves a bad order item out, never the test
  const doc = { items: [{ kind: 'old', target: '浪費' }, { ...ITEM(), explain: '' }] };
  E.orderRepair(doc);
  assert.match(E.orderDrop(doc, E.testProblems(files(LOG), doc)).join(), /left out: Duration/);
  assert.deepEqual(doc.items.map((x) => x.kind), ['old']);
});

test('O6: a word he never learned in the tiles is caught (modelNewWords applies to order items)', () => {
  const lex = new Set(['圖書館', '小時', '中文', '課本', '昨天', '研究', '論文']);
  const seg = (t: string) => {
    const out: string[] = [];
    for (let i = 0; i < t.length;) {
      const w = [4, 3, 2].map((n) => t.slice(i, i + n)).find((w) => lex.has(w)) ?? t[i];
      out.push(w);
      i += w.length;
    }
    return out;
  };
  const doc = { items: [{ ...ITEM(), tiles: ['我', '昨天', '在圖書館', '研究了', '三個小時的', '論文'] }] };
  E.orderRepair(doc);
  assert.match(E.modelNewWords(files(LOG), doc, seg, (w) => lex.has(w)).join(), /研究, 論文/);
  const ok = { items: [ITEM()] };
  E.orderRepair(ok);
  assert.deepEqual(E.modelNewWords(files(LOG), ok, seg, (w) => lex.has(w)), []);
});

test('O7: an Order-it result is logged as kind order and never moves a retest, a K word, or its situations', () => {
  const f = files(LOG);
  const before = E.table(E.readLog(f)).find((x) => x.name === DUR)!;
  const doc = { id: '2026-11-29-1', done: '2026-11-29', items: [{ ...ITEM(), answer: '我昨天在圖書館三個小時的念了中文課本', result: 'fail', natural: '我昨天在圖書館念了三個小時中文課本。', at: '2026-11-29' }] };
  E.orderRepair(doc);
  Object.assign(doc.items[0], { answer: '我昨天在圖書館三個小時的念了中文課本', result: 'fail' });
  const r = E.ingest(f, doc, '2026-11-29');
  const rows = E.readLog(f);
  assert.ok(rows.some((x) => x.kind === 'order' && x.target === DUR && x.result === 'fail'));
  assert.equal(r.open.length, 0);
  const after = E.table(rows).find((x) => x.name === DUR)!;
  assert.deepEqual([after.due, after.fails, after.tries], [before.due, before.fails, before.tries]);
  // a word as an order target: a fail flips no K back to L
  const g = files(LOG);
  E.logRows(g, [{ date: '2026-11-29', target: '圖書館', kind: 'order', result: 'fail', note: 'x' }]);
  assert.match(g.get(E.KW)!, /圖書館\tK/);
  assert.deepEqual(E.situations(E.readLog(g), '圖書館', '2026-01-01'), []);
});

test('O8: a retest that a clean pass retires is stamped beat (the second clean in a row), others not', () => {
  // 浪費: missed, then clean once on its due day (streak 1): the next clean retires it
  const log = row('2026-11-10', '浪費', 'fail', 'old') + row('2026-11-13', '浪費', 'pass', 'old') + row('2026-11-26', DUR, 'fail');
  const doc = { items: [{ kind: 'old', target: '浪費' }, { kind: 'old', target: '浪費' }, { kind: 'leak', target: DUR }, { kind: 'order', target: DUR }] };
  E.stampBeat(files(log), doc);
  assert.deepEqual(doc.items.map((x) => !!(x as Record<string, unknown>).beat), [true, false, false, false]);
});
