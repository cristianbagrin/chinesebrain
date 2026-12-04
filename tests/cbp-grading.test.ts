// Tests and grading (lane B, Dec 2): a retest always has its right form, the writer's code checks, and the grader's
// prompt and parsing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../site/src/cbp/engine.ts';
import { gradePrompt, lastGrade, zhPunct } from '../site/src/cbp/nightly.ts';

const HEAD = 'date\ttarget\tkind\tresult\tnote\n';
const files = (log: string, kw = '') => new Map([[E.LOG, HEAD + log], [E.KW, kw]]) as E.Files;

test('a miss with no right form is refused; a form row in the same batch lets it in', () => {
  const f = files('');
  const miss = { date: '2026-12-02', target: '搞定', kind: 'old', result: 'fail', note: '我修好了 → 搞定了！' };
  assert.match(E.logRows(f, [miss]), /^Not logged: no right form for 搞定/);
  assert.equal(E.readLog(f).length, 0);
  assert.match(E.logRows(f, [{ date: '2026-12-02', target: '搞定', kind: 'form', result: '-', note: '搞定了！' }, miss]), /^Logged 2/);
  // a pass, a none, a TOCFL miss on a non-word, and a drill open nothing: no form needed
  assert.deepEqual(E.formless(f, [{ target: '光', kind: 'old', result: 'pass' }, { target: '光', kind: 'new', result: 'none' }, { target: 'TOCFL reading', kind: 'tocfl', result: 'fail' }, { target: 'Duration after the verb', kind: 'drill', result: 'fail' }]), []);
  assert.deepEqual(E.formless(f, [{ target: '孝順', kind: 'listen', result: 'fail' }]), ['孝順']);
});

test('filing a test: a miss opens its retest with the item model answer (the heard line for a listening miss) as the right form', () => {
  const f = files('2026-12-01\t2026-12-01-1\tsent\t-\tx\n');
  const doc = { id: '2026-12-01-1', done: '2026-12-02', items: [
    { kind: 'old', target: '規劃', model: '我在規劃你的行程。', answer: '我在計劃你的旅遊', result: 'fail', natural: '我在規劃你的行程。', at: '2026-12-02' },
    { kind: 'listen', target: '孝順', hear: 'm: 你兒子真孝順，常常打電話給你。\ng: 對啊。', model: '沒有，他沒辦法回來。', answer: '他回來嗎？', result: 'fail', at: '2026-12-02' },
    { kind: 'old', target: '調查', model: '我在做一個小調查。', answer: '我在做一個小調查。', result: 'pass', at: '2026-12-02' },
  ] };
  const r = E.ingest(f, doc as never, '2026-12-02');
  const forms = E.readLog(f).filter((x) => x.kind === 'form').map((x) => [x.target, x.note]);
  assert.deepEqual(forms, [['孝順', '你兒子真孝順，常常打電話給你。'], ['規劃', '我在規劃你的行程。']]);
  assert.equal(r.graded!.note, '1 of 3 clean');
  assert.ok(E.table(E.readLog(f)).every((x) => x.form));
});

test('backfill: open retests without a form get the natural version of their latest miss; listening and English ones are left', () => {
  const f = files(
    '2026-11-24\t卻\tnew\tpartial\t結果卻味道還好 → 結果味道卻還好。 (58 s)\n' +
    '2026-11-26\t無法\told\tpartial\tBecause of something → Because of system maintenance. (35 s)\n' +
    '2026-11-27\t孝順\tlisten\tfail\t他打電話嗎？ → 沒有，他沒辦法回來。 (22 s)\n' +
    '2026-11-28\t離職\tnew\tpartial\t她離職 → 她上禮拜離職了。\n2026-11-28\t離職\tform\t-\t她上禮拜離職了。\n');
  assert.deepEqual(E.formBackfill(f).map((r) => [r.date, r.target, r.note]), [['2026-11-24', '卻', '結果味道卻還好。']]);
});

test('the writer: a reading ask with nothing to read is refused; a model he was already graded to is a repeat', () => {
  const f = files('2026-11-28\t規律\told\tpartial\t你會規律運動嗎？ → 您平常有規律運動嗎？還是想到才運動？ (29 s)\n');
  const base = { label: 'Lobby', kind: 'old', target: '因此', model: 'Because…', check: 'x' };
  assert.ok(E.testProblems(f, { items: [{ ...base, ask: 'At the park entrance she points at this notice. Tell me in English exactly what it says.' }] }, true).some((p) => /no read line/.test(p)));
  assert.deepEqual(E.testProblems(f, { items: [{ ...base, ask: 'Tell me in English what it says.', read: '由於下雨，因此停課。' }] }, true), []);
  assert.equal(E.repeatProblems(f, { items: [{ target: '規律', model: '您平常有規律運動嗎？還是想到才運動？' }] }).length, 1);
  assert.equal(E.repeatProblems(f, { items: [{ target: '規律', model: '您每天都規律散步嗎？' }] }).length, 0);
});

test('the writer: a model word he never learned is caught when its characters are new to him too', () => {
  const f = files('', '同\tK\t2026-09-21\n事\tK\t2026-09-21\n考試\tK\t2026-09-21\n想\tK\t2026-09-21\n練習\tL\t2026-09-21\n');
  const lex = new Set(['同事', '模擬考', '考試', '練習', '模擬']);
  const seg = (t: string) => (t === '想多練習模擬考' ? ['想', '多', '練習', '模擬考'] : t === '同事' ? ['同事'] : [...t]);
  const out = E.modelNewWords(f, { items: [{ kind: 'old', target: '練習', ask: 'x', model: '想多練習模擬考' }, { kind: 'old', target: '考試', ask: 'x', model: '同事' }] }, seg, (w) => lex.has(w));
  assert.deepEqual(out, ["item 1: the model uses 模擬考, which he hasn't learned"]);
});

test('the grader: the last JSON wins, Chinese punctuation by code, a second try is graded on its own situation', () => {
  assert.equal(lastGrade('{"result":"partial","natural":"a"}\n\nWait — again.\n\n{"result":"pass","natural":"b"}')!.result, 'pass');
  assert.equal(lastGrade('no json'), null);
  assert.equal(zhPunct('如果有任何問題,隨時都可以問我.'), '如果有任何問題，隨時都可以問我。');
  assert.equal(zhPunct('Cyclists, please slow down.'), 'Cyclists, please slow down.');
  const it = { target: '錄音', kind: 'old', ask: 'Interview in the park.', hear: '阿姨，你說你想問我一些問題？', model: '可以錄音嗎？我想錄音。', check: 'Clean: 我想錄音 too', retry: { ask: 'A teacher is about to explain the homework.' } };
  const p = gradePrompt({ it, a: { ...it.retry, answer: '我可以錄音嗎？' }, retry: true });
  assert.match(p, /A teacher is about to explain the homework/);
  assert.doesNotMatch(p, /我想錄音|阿姨，你說/);
  // the board's prompt (test.js) and the night job's are the same words
  const src = readFileSync(new URL('../site/public/plus/board/js/test.js', import.meta.url), 'utf8');
  const board = new Function('overlayText', src.slice(src.indexOf('function gradePrompt(s){'), src.indexOf('// the answer\'s JSON')) + ';return gradePrompt;')(() => '');
  for (const s of [{ it, a: { ...it.retry, answer: '我可以錄音嗎？' }, retry: true }, { it, a: { ...it, answer: '請問，我可以錄下來嗎？' }, retry: false }]) assert.equal(board(s), gradePrompt(s));
  const l = gradePrompt({ it: { target: '規劃', kind: 'listen', ask: 'What is he waiting for?', hear: 'm: …', model: 'x', check: 'y' }, a: { answer: 'He wants the plan by Friday.' }, retry: false });
  assert.match(l, /understanding the exchange he heard \(it is built around 規劃, which he doesn't have to say\)/);
});
