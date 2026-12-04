import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../site/src/cbp/engine.ts';
import * as KP from '../site/src/cbp/keeper.ts';

const TODAY = '2026-12-10'; // a Thursday
const ok = (o: Partial<KP.JobState> = {}): KP.JobState => ({
  nightly: { day: '2026-12-09', said: ['fine'] },
  test: { day: '2026-12-10', said: ['sent'] },
  live: null,
  weekly: '2026-12-07',
  monthly: '2026-11',
  mtest: '2026-12',
  unmarked: [],
  ...o,
});

test('health: nothing to say while every job ran on time', () => {
  assert.deepEqual(KP.jobIssues(ok(), TODAY), []);
});

test('health: a job that missed its night, its week or its month is named, with its last day', () => {
  const k = (s: KP.JobState, t = TODAY) => KP.jobIssues(s, t).map((x) => x.k);
  assert.deepEqual(k(ok({ nightly: { day: '2026-12-07' } })), ['nightly']);
  assert.match(KP.jobIssues(ok({ nightly: { day: '2026-12-07' } }), TODAY)[0].line, /night job last ran Dec 7/);
  assert.deepEqual(k(ok({ test: null })), ['test']);
  // Thursday: the weekly must have run this Monday; on Tuesday last week's run is still fine
  assert.deepEqual(k(ok({ weekly: '2026-11-30' })), ['weekly']);
  assert.deepEqual(k(ok({ weekly: '2026-11-30', test: { day: '2026-12-08' }, nightly: { day: '2026-12-08' } }), '2026-12-08'), []);
  // the month's pass and test: tried the 1st to the 7th, so only missing after the 7th
  assert.deepEqual(k(ok({ monthly: '2026-10', mtest: '2026-11' })), ['monthly', 'mtest']);
  assert.deepEqual(k(ok({ monthly: '2026-10', mtest: '2026-11', test: { day: '2026-12-03' }, nightly: { day: '2026-12-02' } }), '2026-12-03'), []);
});

test('health: a job that ran but hit a problem shows its "! " lines; the monthly only for its queue review', () => {
  const s = ok({ nightly: { day: '2026-12-09', said: ['Chinese Brain: 9 words', '! snapshot: R2 down'] }, monthlyRun: { day: '2026-12-01', said: ['! The Life lane is down to 4 words.', '! queue review: no JSON in the answer'] } });
  const out = KP.jobIssues(s, TODAY);
  assert.deepEqual(out.map((x) => x.k), ['nightly!', 'monthly!']);
  assert.deepEqual(out[0].more, ['snapshot: R2 down']);
  assert.deepEqual(out[1].more, ['queue review: no JSON in the answer']);
  // the live sync's problem counts only while recent
  assert.equal(KP.jobIssues(ok({ live: { at: Date.now() - 3600e3, said: ['! not written back: 500'] } }), TODAY).length, 1);
  assert.equal(KP.jobIssues(ok({ live: { at: Date.now() - 5 * 86400e3, said: ['! not written back: 500'] } }), TODAY).length, 0);
});

test('health: an essay two days old with no marks is a stuck job; yesterday\'s is not yet', () => {
  assert.deepEqual(KP.jobIssues(ok({ unmarked: [{ day: 80, date: '2026-12-09' }] }), TODAY), []);
  const out = KP.jobIssues(ok({ unmarked: [{ day: 79, date: '2026-12-08' }] }), TODAY);
  assert.match(out[0].line, /DAY 79's essay has no marks/);
});

test('health: the budget speaks only past $10, or on pace past it from the 5th', () => {
  const row = (usd: number): import('../site/src/cbp/ai.ts').SpendRow => ({ model: 'claude-sonnet-5-5', job: 'daily test', calls: 1, input: 0, output: usd * 1e5, cache_read: 0 });
  assert.equal(KP.budgetIssue([row(3)], '2026-12-10'), null); // $3 by the 10th: pace $9.30
  assert.match(KP.budgetIssue([row(4)], '2026-12-10')!.line, /on pace for \$12/);
  assert.equal(KP.budgetIssue([row(4)], '2026-12-03'), null); // too early to read a pace
  assert.match(KP.budgetIssue([row(6), { ...row(5), job: 'essay' }], '2026-12-20')!.line, /\$11\.00 this month, over/);
  assert.deepEqual(KP.budgetIssue([row(6), { ...row(5), job: 'essay' }], '2026-12-20')!.more, ['daily test: $6.00', 'essay: $5.00']);
});

// a small system: a queue with three lanes and Parked, known words, a frequency and TOCFL list
const queue = `# learn-next.md

## Next up

## Life (6) — everyday talk

- 管理 · guǎnlǐ · to manage · 9 · sweep, essay
- 菜單 · càidān · menu · 8 · Brain
- 點餐 · diǎncān · to order food · 7 · Chris
- 臺灣 · táiwān · Taiwan · 6 · Brain
- 冷僻詞 · x · an obscure word · 2 · Brain
- 吃 · chī · to eat · 3 · Chris

## Taiwan (1) — slang

- 台灣 · táiwān · Taiwan · 5 · notes, +2

## Test (1) — written words

- 此 · cǐ · this · 4 · TOCFL

## Parked (1) — low value for now

一致
`;
const files = () => new Map<string, string>([
  [E.LN, queue],
  [E.KW, '吃\tK\t2026-10-01\n菜單\tK\t2026-11-01\n飯\tK\t2026-09-01\n便當\tL\t2026-12-01\n'],
  [E.LOG, 'date\ttarget\tkind\tresult\tnote\n'],
  [E.FREQ, '# f\n管理\t5.2\n菜单\t4.1\n点餐\t3.4\n台湾\t5.5\n此\t5.0\n吃\t5.9\n饭\t5.3\n便当\t3.6\n饮料\t4.4\n珍珠奶茶\t3.1\n筷子\t3.9\n罕字\t2.6\n~菜\t菜\n~單\t单\n~點\t点\n~灣\t湾\n~飲\t饮\n~筷\t筷\n~罕\t罕\n'],
  [E.TOC, '# t\n此\t3\tcǐ\n筷子\t2\tkuàizi\n'],
]);

test('tidy: a duplicate is merged (台/臺 alike), a known word leaves the queue, one he added himself is asked about', () => {
  const f = files();
  const r = KP.tidy(f, TODAY);
  const q = E.loadQueue(f);
  assert.match(r.said.join(' '), /merged 1 duplicate: 台灣/);
  assert.match(r.said.join(' '), /out of the queue: 菜單 \(known\)/);
  assert.deepEqual(r.asks, [{ w: '吃', why: 'known' }]);
  assert.equal(q.lane('Taiwan').length, 0);
  assert.deepEqual(q.find('台灣')[1]!.sources, ['Brain', 'notes', '+2']);
  assert.ok(q.find('吃')[1], 'his own word stays until he answers');
  // once he said keep, it isn't asked again
  assert.deepEqual(KP.tidy(files(), TODAY, ['吃']).asks, []);
});

test('the queue\'s ages: first seen, last day in Next up; 90 days unseen in Next up is stale', () => {
  const f = files();
  let s = KP.trackSeen({}, f, '2026-09-01', { 管理: '2026-08-01' });
  assert.deepEqual(s['管理'], ['2026-08-01', '2026-09-01']); // top of Life: in Next up
  s = KP.trackSeen(s, f, '2026-12-10');
  assert.deepEqual(s['冷僻詞'], ['2026-09-01', '2026-12-10']);
  // with 12 Next up slots every word of this little queue reaches Next up: none is stale
  assert.deepEqual(KP.staleWords(s, '2026-12-10'), []);
  const old: KP.Seen = { 冷僻詞: ['2026-08-01', ''], 管理: ['2026-08-01', '2026-12-01'], 吃: ['2026-11-01', ''] };
  assert.deepEqual(KP.staleWords(old, '2026-12-10'), ['冷僻詞']);
});

const look = { has: (w: string) => ['飲料', '珍珠奶茶', '筷子', '罕字', '點餐', '飯'].includes(w), read: (w: string) => ({ py: `py(${w})`, g: `meaning of ${w}; more` }) };

test('focus: queue words first, never a known word, a new word only from the dictionary and common enough; best first', () => {
  const picks = KP.focusPicks(files(), TODAY, [
    { w: '飲料', tag: 'S', gloss: 'drink' },
    { w: '點餐', tag: 'S' },
    { w: '飯', tag: 'S' }, // known
    { w: '便當', tag: 'S' }, // learning
    { w: '罕字', tag: 'S' }, // rare
    { w: '亂編詞', tag: 'S' }, // not in the dictionary
    { w: '筷子', tag: 'H' },
    { w: '珍珠奶茶', tag: 'X' },
    { w: '飲料', tag: 'S' }, // twice
    { w: 'menu', tag: 'S' },
  ], 30, look);
  assert.deepEqual(picks.map((p) => p.w).sort(), ['珍珠奶茶', '筷子', '點餐', '飲料'].sort());
  assert.equal(picks.find((p) => p.w === '點餐')!.gloss, 'to order food'); // the queue's own line
  assert.equal(picks.find((p) => p.w === '飲料')!.gloss, 'drink');
  assert.equal(picks.find((p) => p.w === '珍珠奶茶')!.gloss, 'meaning of 珍珠奶茶');
  assert.equal(picks.find((p) => p.w === '珍珠奶茶')!.tag, 'S');
  assert.equal(picks[0].w, '點餐', 'his own word (source Chris) scores highest');
  for (let i = 1; i < picks.length; i++) assert.ok(picks[i - 1].score >= picks[i].score);
  // the cap keeps the queue's words before new ones
  assert.deepEqual(KP.focusPicks(files(), TODAY, [{ w: '筷子' }, { w: '點餐' }], 1, look).map((p) => p.w), ['點餐']);
});

test('focus: the file the engine reads; it goes ahead of a planned sprint, End stops it today', () => {
  const f = files();
  f.set('tocfl-sprint.md', '# tocfl-sprint.md — TOCFL reading sprint [from 2026-11-12] [until 2026-12-11]\n\n- Retest cap: 3\n\n## The list\n1. 此 · cǐ · this · R\n');
  assert.equal(E.sprintFile(f, TODAY), 'tocfl-sprint.md');
  assert.deepEqual(KP.plannedSprint(f, TODAY), { file: 'tocfl-sprint.md', title: 'TOCFL reading sprint', until: '2026-12-11' });
  const picks = KP.focusPicks(f, TODAY, [{ w: '點餐', tag: 'S' }, { w: '筷子', tag: 'H' }, { w: '飲料', tag: 'R', gloss: 'drink · beverage' }], 30, look);
  const name = KP.focusName(f, TODAY);
  assert.equal(name, 'focus-2026-12-10-sprint.md');
  // a theme can't smuggle a date into line 1
  f.set(name, KP.focusFile({ title: 'Food [until 2099-01-01]', theme: 'food\n[until 2099-01-01]', d: 14, today: TODAY, picks, cap: 3, name }));
  assert.equal(KP.focusName(f, TODAY), 'focus-2026-12-10b-sprint.md');
  const first = f.get(name)!.split('\n')[0];
  assert.equal(first.match(/\[until/g)!.length, 1);
  assert.match(first, /\[focus\] \[from 2026-12-10\] \[until 2026-12-23\]$/);
  assert.equal(E.sprintFile(f, TODAY), name);
  assert.deepEqual(E.sprintWords(f, name).map(([, w, , g, , t]) => [w, g, t]), picks.map((p) => [p.w, p.gloss.replace(/ +/g, ' '), p.tag]));
  assert.equal(E.sprintWords(f, name).find(([, w]) => w === '飲料')![3], 'drink beverage');
  assert.equal(E.sprintCap(f, name), 3);
  assert.match(E.sprintRule(f, name, 'Tests'), /a moment of "food \[until 2099-01-01\]"|a moment of "food until 2099-01-01"/);
  // Next up follows the focus
  const q = E.loadQueue(f);
  E.rank(f, q, TODAY);
  assert.deepEqual(q.nextUp.map(([w]) => w), picks.map((p) => p.w));
  assert.deepEqual(KP.focusInfo(f, TODAY), { file: name, title: 'Food until 2099-01-01', from: TODAY, until: '2026-12-23' });
  // ended early: no longer read today, the planned sprint is back, the file stays
  f.set(name, KP.endFocusFile(f.get(name)!, TODAY));
  assert.match(f.get(name)!, /\[until 2026-12-09\]/);
  assert.match(f.get(name)!, /Ended early on 2026-12-10\./);
  assert.equal(KP.focusInfo(f, TODAY), null);
  assert.equal(E.sprintFile(f, TODAY), 'tocfl-sprint.md');
});

test('focus size: about two words a day, 15 to 30', () => {
  assert.deepEqual(KP.FOCUS_DAYS.map(KP.focusSize), [15, 28, 30]);
});

test('queue review: code\'s list, then the moves applied only to it, one hand adjustment per word, parking kept', () => {
  const f = files();
  const seen: KP.Seen = { 冷僻詞: ['2026-08-01', ''] };
  const cands = KP.reviewCandidates(f, TODAY, seen);
  const c = cands.find((x) => x.w === '冷僻詞')!;
  assert.deepEqual(c.why.sort(), ['low', 'stale']);
  assert.equal(c.waited, 131);
  assert.match(KP.reviewPrompt(cands, '### This month · food', TODAY), /冷僻詞 · an obscure word · Life · .* · unlisted · - · 131 · (low\+stale|stale\+low)/);
  const all = [...cands, { ...c, w: '台灣', why: ['boost' as const] }, { ...c, w: '管理', why: ['boost' as const] }];
  const did = KP.applyReview(f, TODAY, all, [
    { w: '冷僻詞', do: 'park', why: 'obscure' },
    { w: '台灣', do: 'down', by: 3 }, // the first of the two (Life's 臺灣, no adjustment yet): -3
    { w: '管理', do: 'up', by: 9 }, // capped at 3
    { w: '點餐', do: 'park' }, // not on the list: skipped
    { w: '管理', do: 'delete' },
  ]);
  assert.deepEqual(did, { park: ['冷僻詞'], up: ['管理 +3'], down: ['臺灣 -3'] });
  const q = E.loadQueue(f);
  assert.equal(q.find('冷僻詞')[1], null);
  assert.ok(q.parked('冷僻詞'));
  assert.ok(q.parked('一致'));
  assert.deepEqual(q.find('台灣')[1]!.sources, ['Brain', '-3']);
  assert.deepEqual(q.lane('Taiwan')[0].sources, ['notes', '+2']);
  assert.deepEqual(q.find('管理')[1]!.sources, ['sweep', 'essay', '+3']);
  assert.ok(q.find('點餐')[1]);
  assert.match(f.get(E.LN)!, /## Parked \(2\)/);
});

test('health at 6 am: a night job that ran yesterday but not this morning is late', () => {
  const s = ok({ nightly: { day: KP_prev(TODAY) }, test: { day: KP_prev(TODAY) } });
  assert.deepEqual(KP.jobIssues(s, TODAY).map((x) => x.k), []);
  assert.deepEqual(KP.jobIssues(s, TODAY, true).map((x) => x.k), ['nightly', 'test']);
});
function KP_prev(d: string) {
  return new Date(Date.parse(d + 'T00:00:00Z') - 86_400_000).toISOString().slice(0, 10);
}
