// Chinese Brain Plus: the keeper (his call, 2026-12-03: "a system where quality stays high over time"). Behind the
// `plus.keeper` switch. Three parts:
//   health   each morning after the day's test (worker.js `scheduled`, 5:30): plain code, no AI. Did every job run when it
//            should, is this month's Claude spend inside the budget, do the monthly checks pass, is the queue sound.
//            Mechanical queue faults are fixed on the spot (a duplicate merged, a word he knows or has a card for taken
//            out); one he added himself is asked about instead. What's left goes into board/data `keeper.issues`: the
//            board shows one quiet line on Today only when there is something, and it opens the details.
//   focus    a sprint he starts himself on the board (a theme in his words and a length): Sonnet picks the words that fit,
//            from his queue first, then common dictionary words he doesn't have; code checks every word, orders them by
//            the engine's own score and writes the sprint file the engine already reads (`[focus]` goes ahead of the
//            planned sprints while it runs). He can end it early.
//   review   in the monthly pass: code proposes a short list (low value, waiting 90+ days, worth a boost); Opus judges it;
//            code applies it as hand adjustments (+N/-N sources) and parking, with a Log line. Never deletes a word.
// What each did is kept in meta (`job.keeper`, `job.keeper.review`); `keeper.seen` remembers when each queued word was
// first seen and last reached Next up.
import * as E from './engine.ts';
import * as ai from './ai.ts';
import * as MD from './md.ts';
import { reading, glossary } from './look.ts';
import { lexicon } from './cards.ts';
import { loadFiles, getDoc, listDocs, change, today as taipeiToday } from './plus.ts';
import { putDoc, meta, setMeta, type Env } from './nightly.ts';
import { stateChecks, mondayOf, OPUS } from './jobs.ts';
import { essayToday, norm } from './essays.ts';

export const SONNET = 'anthropic:claude-sonnet-5-5';
/** His monthly Claude budget ($6–10); the health line speaks up past the top of it. */
export const BUDGET = 10;
/** A word that has waited this many days without reaching Next up is "stale" (the monthly review's input). */
export const STALE_DAYS = 90;

const json = (t: string) => {
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no JSON in the answer');
  return JSON.parse(m[0]);
};
const ADJ = /^[+-]\d+(\.\d+)?$/;
const HAN = /^[㐀-鿿豈-﫿]{1,6}$/;
const isChris = (e: E.Entry) => e.sources.some((s) => s.split(/\s+/)[0] === 'Chris');
const days = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);
const monthBefore = (m: string) => E.plus(m + '-01', -1).slice(0, 7);
const LANES = Object.keys(E.LANES);

/** The plus.keeper switch, for the CBP owner or everyone (as nightly.ts drillOn). */
export async function keeperOn(env: Env) {
  if (!env.FLAGS) return false;
  const r = await env.FLAGS.prepare("SELECT 1 AS on1 FROM flags WHERE flag = 'plus.keeper' AND (who = '*' OR who = (SELECT who FROM flags WHERE flag = 'plus.write' AND who != '*' ORDER BY at, who LIMIT 1)) LIMIT 1").first<{ on1: number }>();
  return !!r;
}

// ---------- health: the rules (pure) ----------
export type Issue = { k: string; line: string; more?: string[] };
type Run = { day?: string; at?: number; said?: string[] } | null;
export type JobState = {
  nightly: Run;
  test: Run;
  live: Run;
  weekly: string | null; // job.weekly.day
  monthly: string | null; // job.monthly.month
  mtest: string | null; // job.mtest.month
  unmarked: { day: number; date: string }[]; // essays whose day is over and have no marks
  monthlyRun?: Run; // job.monthly: its last run's report
};
const bangs = (r: Run) => (r?.said ?? []).filter((x) => x.startsWith('! ')).map((x) => x.slice(2));

/** Every job ran when it should have, and its last run said nothing went wrong. `today` is Taipei's date. The check runs
 *  at 6 am on its own tick, so a night job that died with its run is still reported; `ranToday` (after 5:30 am) expects
 *  today's night job and test, else yesterday's do. */
export function jobIssues(s: JobState, today: string, ranToday = false): Issue[] {
  const out: Issue[] = [];
  const late = (name: string, k: string, day: string | undefined, by: string) => {
    if (!day || E.cmp(day, by) < 0) out.push({ k, line: `${name} last ran ${day ? fmt(day) : 'never'}.` });
  };
  const due = ranToday ? today : E.plus(today, -1);
  late('The night job', 'nightly', s.nightly?.day, due);
  late('The morning test job', 'test', s.test?.day, due);
  const thisMonth = s.monthlyRun?.day?.slice(0, 7) === today.slice(0, 7) ? s.monthlyRun : null;
  for (const [r, name, k] of [[s.nightly, 'The night job', 'nightly!'], [s.test, 'The morning test job', 'test!'], [thisMonth, 'The monthly pass', 'monthly!']] as const) {
    // the monthly's own "! " lines are its checks (counted here from the files): only a failed queue review is news
    const b = bangs(r).filter((x) => k !== 'monthly!' || x.startsWith('queue review'));
    if (b.length) out.push({ k, line: `${name} hit ${b.length === 1 ? 'a problem' : `${b.length} problems`}.`, more: b.slice(0, 6) });
  }
  // the live sync's last run, when it was in the last two days
  const lb = s.live?.at && Date.now() - s.live.at < 2 * 86_400_000 ? bangs(s.live) : [];
  if (lb.length) out.push({ k: 'live!', line: 'The Chinese Brain sync hit a problem.', more: lb.slice(0, 6) });
  // the essays: yesterday's is marked at 5 am; one two days old and still unmarked means the job is stuck
  const stuck = s.unmarked.filter((e) => E.cmp(e.date, E.plus(today, -1)) < 0);
  if (stuck.length) out.push({ k: 'essay', line: `${stuck.length === 1 ? `DAY ${stuck[0].day}'s essay has` : `${stuck.length} essays have`} no marks yet.`, more: stuck.map((e) => `DAY ${e.day} (${fmt(e.date)})`) });
  // the week's pass is tried Monday to Wednesday: from Thursday it must have run this week, before that last week
  const mon = mondayOf(today);
  late('The weekly essay pass', 'weekly', s.weekly ?? undefined, days(mon, today) >= 3 ? mon : E.plus(mon, -7));
  // the month's pass and the monthly test are tried the 1st to the 7th
  const dom = Number(today.slice(8)), month = today.slice(0, 7), prev = monthBefore(month);
  const want = dom > 7 ? prev : monthBefore(prev);
  if (!s.monthly || E.cmp(s.monthly, want) < 0) out.push({ k: 'monthly', line: `The monthly pass last covered ${s.monthly ? monthName(s.monthly) : 'nothing'}.` });
  if (dom > 7 && (!s.mtest || E.cmp(s.mtest, month) < 0)) out.push({ k: 'mtest', line: `No monthly test was sent in ${monthName(month)}.` });
  return out;
}

/** This month's Claude spend against the budget: over it, or on pace to pass it (from the 5th, when the pace means
 *  something). The jobs costing the most come with it. */
export function budgetIssue(rows: ai.SpendRow[], today: string, budget = BUDGET): Issue | null {
  const spent = rows.reduce((t, r) => t + ai.usd(r), 0);
  const dom = Number(today.slice(8)), len = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate();
  const pace = (spent / dom) * len;
  const by = new Map<string, number>();
  for (const r of rows) by.set(r.job, (by.get(r.job) ?? 0) + ai.usd(r));
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([j, v]) => `${j}: $${v.toFixed(2)}`);
  if (spent > budget) return { k: 'spend', line: `Claude has cost $${spent.toFixed(2)} this month, over the $${budget} budget.`, more: top };
  if (dom >= 5 && pace > budget) return { k: 'spend', line: `Claude is on pace for $${pace.toFixed(0)} this month ($${spent.toFixed(2)} so far, budget $${budget}).`, more: top };
  return null;
}

// ---------- the queue ----------
export type Seen = Record<string, [string, string]>; // word → [first seen in the queue, last day in Next up ('' never)]

/** Words in the queue this morning: when each was first seen, and the days it sat in Next up. A word that left the
 *  queue is forgotten. `since` dates the words already there the first time (the oldest kept version of the queue). */
export function trackSeen(seen: Seen, files: E.Files, today: string, since: Record<string, string> = {}): Seen {
  const q = E.loadQueue(files);
  E.rank(files, q, today);
  const up = new Set(q.nextUp.map(([w]) => E.key(w)));
  const out: Seen = {};
  for (const [, e] of q.entries()) {
    const w = E.key(e.word), was = seen[w];
    out[w] = [was?.[0] ?? since[w] ?? today, up.has(w) ? today : was?.[1] ?? ''];
  }
  return out;
}
/** The words that have waited STALE_DAYS or more and never reached Next up. */
export function staleWords(seen: Seen, today: string) {
  return Object.entries(seen).filter(([, [first, up]]) => !up && days(first, today) >= STALE_DAYS).map(([w]) => w);
}

/** Mechanical queue faults, fixed by code: a word in two lanes (merged into the higher one, its sources joined), a word
 *  he knows (K) or already has a card for, still queued (taken out). One he added himself (source Chris) is never taken
 *  out: it comes back in `asks`. Returns what it did; `files` holds the result. */
export function tidy(files: E.Files, today: string, kept: string[] = []) {
  const q = E.loadQueue(files), st = E.kwStatus(E.loadKw(files));
  const carded = new Set([...E.ankiTargets(files), ...E.readLog(files).filter((r) => r.kind === 'card').map((r) => E.key(r.target))]);
  const said: string[] = [], asks: { w: string; why: string }[] = [];
  // duplicates: the same word (台/臺 alike) twice in the lanes
  const firstAt = new Map<string, E.Entry>(), merged: string[] = [];
  for (const lane of LANES) {
    const s = q.sections.find((x) => x[0] === lane);
    if (!s) continue;
    s[2] = (s[2] as E.Entry[]).filter((e) => {
      const w = E.key(e.word), had = firstAt.get(w);
      if (!had) return firstAt.set(w, e), true;
      for (const src of e.sources) if (!had.sources.includes(src) || ADJ.test(src)) had.sources.push(src);
      merged.push(e.word);
      return false;
    });
  }
  if (merged.length) said.push(`merged ${merged.length} duplicate${merged.length > 1 ? 's' : ''}: ${merged.join(', ')}`);
  // known or carded, still queued
  const out: string[] = [];
  for (const [, e] of [...q.entries()]) {
    const w = E.key(e.word), s = st.get(w)?.[0];
    const why = s === 'K' ? 'known' : s === 'L' && carded.has(w) ? 'has a card' : '';
    if (!why) continue;
    if (isChris(e)) {
      if (!kept.includes(w)) asks.push({ w, why });
      continue;
    }
    q.remove(e.word);
    out.push(`${e.word} (${why})`);
  }
  if (out.length) said.push(`out of the queue: ${out.join(', ')}`);
  if (merged.length || out.length) q.save(files, today);
  return { said, asks };
}

/** Faults that code can't settle, for the health line: lanes running low and the like (stateChecks), plus a word he
 *  added that is waiting on his answer. */
export function queueIssues(files: E.Files, today: string, asks: { w: string; why: string }[]): Issue[] {
  const out: Issue[] = stateChecks(files, today).map((line, i) => ({ k: `check${i}`, line }));
  if (asks.length) out.push({ k: 'ask', line: `${asks.length === 1 ? 'A word you added looks' : `${asks.length} words you added look`} done.`, more: asks.map((a) => `${a.w}: ${a.why === 'known' ? 'you know it' : 'it has a card'}`) });
  return out;
}

// ---------- health: the run ----------
/** The health check: tidy the queue, check everything, put what's wrong (or nothing) into board/data `keeper`. */
export async function health(env: Env, o: { dry?: boolean; force?: boolean } = {}) {
  if (!o.force && !(await keeperOn(env))) return null;
  const today = taipeiToday(), said: string[] = [];
  const kept = JSON.parse((await meta(env, 'keeper.kept')) ?? '[]') as string[];
  // the mechanical fixes first, so the checks see the queue as it will stay
  let asks: { w: string; why: string }[] = [];
  const fix = (f: E.Files) => {
    const t = tidy(f, today, kept);
    asks = t.asks;
    said.push(...t.said);
    return t.said.join(' · ');
  };
  let files: E.Files;
  if (o.dry) fix((files = await loadFiles(env as never)));
  else {
    const did = await change(env as never, fix);
    if (did) await change(env as never, (f) => (f.set(E.MEMORY, MD.logLine(f.get(E.MEMORY) ?? '', `- ${today} · keeper: ${did}.`)), ''));
    files = await loadFiles(env as never);
  }
  const j = async (k: string) => JSON.parse((await meta(env, k)) ?? 'null');
  const essays = (await listDocs(env as never, 'essays')).map((d) => d.data as Record<string, unknown>);
  const reviewed = new Set((await env.CBP.prepare("SELECT id FROM docs WHERE col = 'reviews'").all<{ id: string }>()).results.map((r) => r.id));
  const now = essayToday(essays);
  // marking began with DAY 49 (Oct 2026): essays before the first one marked never will be, and aren't a stuck job
  const firstMarked = Math.min(...[...reviewed].map((id) => Number(id.slice(1))).filter((n) => n > 0));
  const unmarked = essays.filter((e) => norm(e.text).trim() && String(e.date) < now && Number(e.day) > firstMarked && !reviewed.has(`d${String(e.day).padStart(3, '0')}`)).map((e) => ({ day: Number(e.day), date: String(e.date) }));
  const state: JobState = { nightly: await j('nightly'), test: await j('job.test'), live: await j('brain_live'), weekly: await meta(env, 'job.weekly.day'), monthly: await meta(env, 'job.monthly.month'), mtest: await meta(env, 'job.mtest.month'), unmarked, monthlyRun: await j('job.monthly') };
  const rows = (await env.CBP.prepare('SELECT model, job, calls, input, output, cache_read FROM spend WHERE month = ?').bind(today.slice(0, 7)).all<ai.SpendRow>()).results;
  const board = ((await getDoc(env as never, 'board', 'data')) ?? {}) as Record<string, unknown>;
  const t = new Date(Date.now() + 8 * 3600e3), after = t.getUTCHours() * 60 + t.getUTCMinutes() >= 5 * 60 + 45;
  const issues = [...jobIssues(state, today, after), ...[budgetIssue(rows, today)].filter((x): x is Issue => !!x), ...queueIssues(files, today, asks)];
  // the monthly pass's proposal (a Part 1–2 rule failing), while it is this month's: nobody saw it on Progress
  const al = board.alerts as { day?: string; list?: string[] } | null;
  // one he marked Done (keeper.js) stays away
  const settled = JSON.parse((await meta(env, 'keeper.settled')) ?? '[]') as string[];
  for (const a of al?.list ?? []) if (a.startsWith('Proposal: ') && !settled.includes(a) && String(al?.day ?? '').slice(0, 7) === today.slice(0, 7)) issues.push({ k: 'proposal', line: 'The monthly pass proposes a change to your rules.', more: [a.slice(10)] });
  // the queue's ages, for the monthly review
  const seen = JSON.parse((await meta(env, 'keeper.seen')) ?? 'null') as Seen | null;
  const since = seen ? {} : await firstSeen(env);
  const next = trackSeen(seen ?? {}, files, today, since);
  const keeper = { day: today, issues, asks, focus: focusInfo(files, today) };
  said.push(...issues.map((x) => '! ' + x.line));
  if (o.dry) return { said, keeper, stale: staleWords(next, today).length };
  await setMeta(env, 'keeper.seen', JSON.stringify(next)).run();
  await setMeta(env, 'keeper.asks', JSON.stringify(asks)).run();
  await putDoc(env, 'board', 'data', { keeper }, 'update');
  await setMeta(env, 'job.keeper', JSON.stringify({ at: Date.now(), day: today, said })).run();
  return said;
}

/** The first time: each queued word dated by the oldest kept version of the queue that has it (history), else today. */
async function firstSeen(env: Env) {
  const r = await env.CBP.prepare("SELECT data, at FROM history WHERE col = 'file' AND id = ? ORDER BY at LIMIT 1").bind(E.LN).first<{ data: string; at: number }>();
  if (!r) return {};
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date(r.at));
  return Object.fromEntries([...E.loadQueue(new Map([[E.LN, r.data]])).entries()].map(([, e]) => [E.key(e.word), day]));
}

/** He answered about a word he added: drop it from the queue, or keep it (never asked again). */
export async function answer(env: Env, b: { w?: unknown; drop?: unknown; settle?: unknown }) {
  if (b.settle === 'proposal') return settleProposal(env);
  const w = E.key(String(b.w ?? ''));
  if (!HAN.test(w)) throw new Error('No such word.');
  const today = taipeiToday();
  if (b.drop) {
    await change(env as never, (f) => {
      const q = E.loadQueue(f);
      if (!q.remove(w)) return '';
      q.save(f, today);
      f.set(E.MEMORY, MD.logLine(f.get(E.MEMORY) ?? '', `- ${today} · keeper: ${w} out of the queue (his call).`));
      return '';
    });
  } else {
    const kept = JSON.parse((await meta(env, 'keeper.kept')) ?? '[]') as string[];
    await setMeta(env, 'keeper.kept', JSON.stringify([...new Set([...kept, w])])).run();
  }
  const asks = (JSON.parse((await meta(env, 'keeper.asks')) ?? '[]') as { w: string }[]).filter((a) => a.w !== w);
  await setMeta(env, 'keeper.asks', JSON.stringify(asks)).run();
  const board = ((await getDoc(env as never, 'board', 'data')) ?? {}) as Record<string, unknown>;
  const k = (board.keeper ?? {}) as { issues?: Issue[] };
  const issues = (k.issues ?? []).map((x) => (x.k === 'ask' ? { ...x, more: (x.more ?? []).filter((m) => !m.startsWith(w + ':')) } : x)).filter((x) => x.k !== 'ask' || x.more?.length);
  const files = await loadFiles(env as never);
  return putDoc(env, 'board', 'data', { ...E.boardPayload(files, today), keeper: { ...k, issues, asks } }, 'update');
}

/** He marked the monthly pass's proposal Done (it's in place, or he decided against it): it leaves the health line. */
async function settleProposal(env: Env) {
  const board = ((await getDoc(env as never, 'board', 'data')) ?? {}) as Record<string, unknown>;
  const al = board.alerts as { list?: string[] } | null;
  const settled = JSON.parse((await meta(env, 'keeper.settled')) ?? '[]') as string[];
  const now = (al?.list ?? []).filter((a) => a.startsWith('Proposal: '));
  await setMeta(env, 'keeper.settled', JSON.stringify([...new Set([...settled, ...now])].slice(-12))).run();
  const k = (board.keeper ?? {}) as { issues?: Issue[] };
  const files = await loadFiles(env as never);
  return putDoc(env, 'board', 'data', { ...E.boardPayload(files, taipeiToday()), keeper: { ...k, issues: (k.issues ?? []).filter((x) => x.k !== 'proposal') } }, 'update');
}

// ---------- focus sprints ----------
export const FOCUS_DAYS = [7, 14, 30];
/** How many words a focus of this many days gets: about two a day, 15 to 30. */
export const focusSize = (d: number) => Math.min(30, Math.max(15, Math.round(d * 2)));
const clean = (s: unknown, n: number) => String(s ?? '').replace(/[\[\]\n\r·`*#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export type Pick = { w: string; py: string; gloss: string; tag: 'S' | 'H' | 'R'; queued: boolean; score: number };

/** The words Claude picked, checked and ordered by code: Traditional characters only, never a word he knows or is
 *  learning (K or L), a new word only when the dictionary has it and it is common enough (in the frequency list or the
 *  TOCFL list); every word scored by the engine's own ranking (his sources, frequency, TOCFL level, characters it
 *  unlocks), his queue's words first, the best `n` kept, then all of them in score order. */
export function focusPicks(files: E.Files, today: string, picks: unknown, n: number, look: { has(w: string): boolean; read(w: string): { py: string; g: string } }): Pick[] {
  const st = E.kwStatus(E.loadKw(files)), q = E.loadQueue(files), toc = E.tocfl(files);
  const seen = new Set<string>(), queued: Pick[] = [], fresh: Pick[] = [];
  const temp = E.loadQueue(files);
  for (const p of Array.isArray(picks) ? picks : []) {
    const raw = String((p as Record<string, unknown>)?.w ?? '').trim();
    const w = E.key(raw);
    if (!HAN.test(w) || seen.has(w) || st.has(w)) continue;
    seen.add(w);
    const tag = (['S', 'H', 'R'].includes(String((p as Record<string, unknown>).tag)) ? String((p as Record<string, unknown>).tag) : 'S') as Pick['tag'];
    const [, e] = q.find(w);
    if (e) {
      queued.push({ w: e.word, py: clean(e.pinyin, 40) || look.read(w).py, gloss: clean(e.gloss, 80), tag, queued: true, score: 0 });
      continue;
    }
    if (!look.has(raw) && !look.has(w)) continue;
    const z = E.zipf(files, w);
    if (!toc.has(w) && !(z !== null && z >= 3)) continue; // rare: not worth a focus
    const r = look.read(raw);
    fresh.push({ w: raw, py: clean(r.py, 40), gloss: clean((p as Record<string, unknown>).gloss, 80) || clean(r.g.split(';')[0], 80), tag, queued: false, score: 0 });
    temp.lane('Life').push({ word: raw, pinyin: r.py, gloss: '', sources: ['focus'] });
  }
  // the engine scores the queue's words and the new ones alike (a new word's only source is this focus: weight 1)
  E.rank(files, temp, today);
  const score = new Map([...temp.entries()].map(([, e]) => [E.key(e.word), e.raw ?? 0]));
  for (const p of [...queued, ...fresh]) p.score = score.get(E.key(p.w)) ?? 0;
  const by = (a: Pick, b: Pick) => b.score - a.score || E.cmp(a.w, b.w);
  const keep = [...queued.sort(by), ...fresh.sort(by)].filter((p) => p.py && p.gloss).slice(0, n);
  return keep.sort(by);
}

export function focusPrompt(theme: string, d: number, n: number, files: E.Files) {
  const q = E.loadQueue(files);
  const queue = [...q.entries()].map(([lane, e]) => `${e.word} · ${e.gloss.slice(0, 50)} (${lane})`).join('\n');
  const known = [...E.kwStatus(E.loadKw(files)).keys()].join(' ');
  return `Chris (Taiwanese Chinese, high A2, lives in Taipei) wants a focus sprint on "${theme}" for ${d} days: about ${n} words he cards one by one. Pick the words that serve that focus best.

Reply with only this JSON: {"title": string, "words": [{"w": string, "tag": "S" | "H" | "R", "gloss": string}]}
- title: the focus in 1 to 4 plain English words, capitalized like a title ("Food", "At the doctor", "TOCFL listening").
- words: first every word from his queue below that truly fits the focus, then new words he doesn't have, ${n + 10} at most in all. New words: the ones a Taiwanese person really uses for this (Taiwan usage and Traditional characters: 計程車, not 出租車), common and useful first (everyday frequency, TOCFL Novice to Level 4), single dictionary words or set phrases, never a word in his known list below, never a name.
- tag: S he will say it, H he must catch it by ear, R he only reads it (signs, menus, forms, written notices). A listening focus is mostly H, a reading one mostly R.
- gloss: a short English meaning for this sense, with a 2-to-6-character Chinese example in parentheses when it helps (點餐 → "to order food (我要點餐)").

His queue (word · gloss (lane)):
${queue}

Words he knows or is learning (never pick these): ${known}`;
}

/** The sprint file for a focus: the engine reads its first line ([focus] [from] [until]) and its numbered list, the
 *  card kit its Cards line and the test plan its Tests line and Retest cap. */
export function focusFile(o: { title: string; theme: string; d: number; today: string; picks: Pick[]; cap: number; name: string }) {
  const until = E.plus(o.today, o.d - 1);
  const t = clean(o.theme, 80);
  return [
    `# ${o.name} — Focus: ${clean(o.title, 40)} [focus] [from ${o.today}] [until ${until}]`,
    '',
    `Started by Chris on the board: "${t}", ${o.d} days. While it runs it owns Next up, ahead of any planned sprint (the planned one's dates don't move). End on the board stops it early.`,
    '',
    '## How the sprint changes tutoring',
    `- **Cards**: normal card structure. One example may be a line he'd say or hear around "${t}"; the other stays general.`,
    '- **S** = he says it. **H** = he has to catch it by ear. **R** = he reads it.',
    `- **Tests**: every situation is a moment of "${t}". S words: the usual rule, never the target in the prompt. H words: the target sits inside what someone says, in the item's \`hear\` field. R words go in a \`read\` item.`,
    `- Retest cap: ${o.cap}`,
    '',
    '## The list',
    ...o.picks.map((p, i) => `${i + 1}. ${p.w} · ${p.py} · ${p.gloss} · ${p.tag}`),
    '',
  ].join('\n');
}

/** The focus running today, for the board: its name, its title, its dates. null when none is on. */
export function focusInfo(files: E.Files, today: string) {
  const sp = E.sprintFile(files, today);
  if (!sp) return null;
  const first = (files.get(sp) ?? '').split('\n')[0];
  if (!first.includes('[focus]')) return null;
  return { file: sp, title: /Focus: (.+?) \[focus\]/.exec(first)?.[1] ?? 'Focus', from: /\[from ([\d-]+)\]/.exec(first)?.[1] ?? today, until: /\[until ([\d-]+)\]/.exec(first)?.[1] ?? today };
}
/** The planned sprint a focus would put on hold today, if any (for the start sheet). */
export function plannedSprint(files: E.Files, today: string) {
  const sp = E.sprintFile(files, today);
  if (!sp || (files.get(sp) ?? '').split('\n')[0].includes('[focus]')) return null;
  const first = (files.get(sp) ?? '').split('\n')[0];
  return { file: sp, title: /—\s*(.+?)\s*\[/.exec(first)?.[1] ?? sp, until: /\[until ([\d-]+)\]/.exec(first)?.[1] ?? '' };
}

/** A focus ended early: its until becomes yesterday, so the engine stops reading it today. The file stays as a record. */
export function endFocusFile(text: string, today: string) {
  const l = text.split('\n');
  l[0] = l[0].replace(/\[until [\d-]+\]/, `[until ${E.plus(today, -1)}]`);
  const i = l.findIndex((x, n) => n > 0 && x.startsWith('Started by Chris'));
  if (i > 0) l.splice(i + 1, 0, '', `Ended early on ${today}.`);
  return l.join('\n');
}

/** A name for today's focus file that isn't taken (focus-2026-12-03-sprint.md, then …-03b-…). */
export function focusName(files: E.Files, today: string) {
  for (const s of ['', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    const n = `focus-${today}${s}-sprint.md`;
    if (!files.has(n)) return n;
  }
  return `focus-${today}-${Date.now()}-sprint.md`;
}

export class Bad extends Error {}

/** POST plus/focus {theme, days}: Sonnet picks, code checks and writes. Returns the board's new Next up and the focus. */
export async function startFocus(env: Env, b: { theme?: unknown; days?: unknown }) {
  const theme = clean(b.theme, 80), d = Number(b.days);
  if (!theme) throw new Bad('Say what to focus on.');
  if (!FOCUS_DAYS.includes(d)) throw new Bad('Pick a length.');
  const today = taipeiToday();
  let files = await loadFiles(env as never);
  if (focusInfo(files, today)) throw new Bad('A focus is on: end it first.');
  const n = focusSize(d);
  const [lex, gl] = await Promise.all([lexicon(env as never), glossary(env as never)]);
  const look = { has: (w: string) => lex.has(w) || lex.has(w.replace(/台/g, '臺')), read: (w: string) => reading(lex, gl, w) };
  const out = json((await ai.text(env, SONNET, focusPrompt(theme, d, n, files), { effort: 'low', maxTokens: 8000, job: 'focus' })).text);
  const picks = focusPicks(files, today, out.words, n, look);
  if (picks.length < 5) throw new Bad('Too few words fit that. Try it in other words.');
  const cap = E.table(E.readLog(files)).filter((x) => E.cmp(x.due!, today) <= 0).length > 10 ? 5 : 3;
  const title = clean(out.title, 40) || theme;
  const name = focusName(files, today);
  await change(env as never, (f) => {
    f.set(name, focusFile({ title, theme, d, today, picks, cap, name }));
    E.loadQueue(f).save(f, today); // Next up follows the focus now
    f.set(E.MEMORY, MD.logLine(f.get(E.MEMORY) ?? '', `- ${today} · focus started: "${theme}", ${d} days, ${picks.length} words (${picks.filter((p) => p.queued).length} from the queue) in \`${name}\`.`));
    return '';
  });
  files = await loadFiles(env as never);
  return board(env, files, today);
}

/** POST plus/focus/end: the running focus stops today. */
export async function endFocus(env: Env) {
  const today = taipeiToday();
  let files = await loadFiles(env as never);
  const fo = focusInfo(files, today);
  if (!fo) throw new Bad('No focus is on.');
  await change(env as never, (f) => {
    f.set(fo.file, endFocusFile(f.get(fo.file) ?? '', today));
    E.loadQueue(f).save(f, today);
    f.set(E.MEMORY, MD.logLine(f.get(E.MEMORY) ?? '', `- ${today} · focus "${fo.title}" ended early (\`${fo.file}\`).`));
    return '';
  });
  files = await loadFiles(env as never);
  return board(env, files, today);
}

/** board/data with Next up and the focus as they are now. */
async function board(env: Env, files: E.Files, today: string) {
  const had = ((await getDoc(env as never, 'board', 'data')) ?? {}) as Record<string, unknown>;
  const keeper = { ...((had.keeper as object) ?? {}), focus: focusInfo(files, today) };
  return putDoc(env, 'board', 'data', { ...E.boardPayload(files, today), keeper }, 'update');
}

/** GET plus/focus: what the start sheet needs (the planned sprint a focus would put on hold). */
export async function focusState(env: Env) {
  const today = taipeiToday(), files = await loadFiles(env as never);
  return { focus: focusInfo(files, today), hold: plannedSprint(files, today), days: FOCUS_DAYS };
}

// ---------- the monthly queue review ----------
export type Cand = { w: string; lane: string; gloss: string; score: number; sources: string[]; zipf: number | null; level: string; waited: number | null; why: ('low' | 'stale' | 'boost')[] };

/** Code's short list for the month: the lowest-value words (bottom of each lane: rare, unlisted, niche), the ones that
 *  have waited STALE_DAYS without reaching Next up, and the ones that may deserve a boost (he reached for them in his
 *  own writing or tests more than once, or they are very common yet ranked low). At most `max` in all. */
export function reviewCandidates(files: E.Files, today: string, seen: Seen, max = 40): Cand[] {
  const q = E.loadQueue(files);
  E.rank(files, q, today);
  const toc = E.tocfl(files), stale = new Set(staleWords(seen, today));
  const by = new Map<string, Cand>();
  const add = (lane: string, e: E.Entry, why: Cand['why'][number]) => {
    const w = E.key(e.word);
    const c = by.get(w) ?? { w: e.word, lane, gloss: e.gloss.slice(0, 60), score: e.raw ?? 0, sources: e.sources, zipf: E.zipf(files, w), level: toc.get(w) ?? '', waited: seen[w] ? days(seen[w][0], today) : null, why: [] };
    if (!c.why.includes(why)) c.why.push(why);
    by.set(w, c);
  };
  for (const lane of LANES) {
    const l = q.lane(lane);
    // low: the bottom of the lane, but only words that are rare or unlisted (a lane's tail of common words is fine)
    for (const e of l.slice(-12)) {
      const z = E.zipf(files, e.word);
      if (z === null || z < 3.2) add(lane, e, 'low');
    }
    // boost: his own writing or tests reached for it twice or more; or a common word sitting in the lane's lower half
    l.forEach((e, i) => {
      const mine = e.sources.filter((s) => ['essay', 'test', 'free', 'Chris'].includes(s.split(/\s+/)[0])).length;
      const z = E.zipf(files, e.word);
      if (i >= 12 && (mine >= 2 || (z !== null && z >= 4.8 && i > l.length / 2))) add(lane, e, 'boost');
    });
  }
  for (const [lane, e] of q.entries()) if (stale.has(E.key(e.word))) add(lane, e, 'stale');
  const list = [...by.values()];
  // the cap: boosts first by score, then the lowest-value low and stale words
  const boosts = list.filter((c) => c.why.includes('boost')).sort((a, b) => b.score - a.score).slice(0, 10);
  const rest = list.filter((c) => !boosts.includes(c)).sort((a, b) => a.score - b.score).slice(0, max - boosts.length);
  return [...boosts, ...rest];
}

export function reviewPrompt(cands: Cand[], thisMonth: string, today: string) {
  return `You keep Chris's Chinese word queue worth his time (Taiwanese Chinese, high A2, lives in Taipei). Code scores every queued word (his own sources, frequency, TOCFL level, characters it unlocks); a hand adjustment (+N / -N) moves a word for what the score can't see. Once a month you judge a short list code picked. Today is ${today}.

Reply with only this JSON: {"moves": [{"w": string, "do": "park" | "down" | "up" | "keep", "by": 1 | 2 | 3, "why": string}], "log": string}
- park: not worth learning now (rare, obscure, a name, a duplicate of a word he has, too formal or too niche for his life). It leaves the queue for the Parked list; nothing is deleted. Park freely only words no source of his own asked for; a word from Chris, essay, test or free needs a strong reason.
- down / up by 1 to 3: it stays, but ranks lower or higher than its score says (up: spoken glue, a word his life or this month's focus keeps needing; down: niche, or he can already say it another way).
- keep: the score is right.
- why: a few plain words.
- One move per word on the list, none for other words. At most 15 parks.
- log: one line for his Log saying what moved, in a few words.

This month's focus:
${thisMonth || '(none written)'}

The list (word · gloss · lane · score · sources · frequency (Zipf, 1–7) · TOCFL level · days queued · why code picked it):
${cands.map((c) => `${c.w} · ${c.gloss} · ${c.lane} · ${c.score} · ${c.sources.join(', ')} · ${c.zipf ?? 'unlisted'} · ${c.level || '-'} · ${c.waited ?? '?'} · ${c.why.join('+')}`).join('\n')}`;
}

/** Opus's moves, applied by code to the words on the list only: up/down as one hand adjustment per word (it replaces an
 *  earlier one, so they never pile up), park into the Parked list. Unknown words and moves are skipped. */
export function applyReview(files: E.Files, today: string, cands: Cand[], moves: unknown) {
  const q = E.loadQueue(files), on = new Map(cands.map((c) => [E.key(c.w), c]));
  const did: Record<string, string[]> = { park: [], up: [], down: [] };
  for (const m of Array.isArray(moves) ? moves : []) {
    const r = m as Record<string, unknown>, w = E.key(String(r.w ?? ''));
    const what = String(r.do ?? '');
    if (!on.has(w) || !['park', 'up', 'down'].includes(what)) continue;
    const [, e] = q.find(w);
    if (!e) continue;
    if (what === 'park') {
      if (did.park.length >= 15) continue;
      q.remove(e.word);
      let s = q.sections.find((x) => x[0] === 'Parked');
      if (!s) q.sections.push((s = ['Parked', 'low value for now', []]));
      const body = s[2] as string[];
      const i = body.length - 1;
      if (i >= 0 && body[i].trim()) body[i] = `${body[i]} · ${e.word}`;
      else body.push(e.word);
      did.park.push(e.word);
    } else {
      const by = Math.min(3, Math.max(1, Math.round(Number(r.by) || 1))) * (what === 'up' ? 1 : -1);
      const old = e.sources.filter((s) => ADJ.test(s)).reduce((a, s) => a + parseFloat(s), 0);
      const sum = Math.max(-6, Math.min(6, old + by));
      e.sources = [...e.sources.filter((s) => !ADJ.test(s)), ...(sum ? [(sum > 0 ? '+' : '') + String(sum)] : [])];
      did[what].push(`${e.word} ${by > 0 ? '+' : ''}${by}`);
    }
  }
  q.changed = true;
  q.save(files, today);
  return did;
}

/** The month's queue review (jobs.ts monthly, after the numbers): code's list, Opus's judgment, code's changes, a Log
 *  line. Once a month; `dry` shows the list and Opus's answer without saving. */
export async function queueReview(env: Env, o: { dry?: boolean; force?: boolean } = {}) {
  if (!o.force && !(await keeperOn(env))) return null;
  const today = taipeiToday(), month = today.slice(0, 7);
  if (!o.dry && !o.force && (await meta(env, 'job.keeper.review.month')) === month) return null;
  const files = await loadFiles(env as never);
  const seen = (JSON.parse((await meta(env, 'keeper.seen')) ?? 'null') as Seen | null) ?? trackSeen({}, files, today, await firstSeen(env));
  const cands = reviewCandidates(files, today, seen);
  if (!cands.length) return ['nothing to review'];
  const tm = MD.section(files.get(E.MEMORY) ?? '', 'This month');
  const out = json((await ai.text(env, OPUS, reviewPrompt(cands, tm ? tm.head + tm.body : '', today), { effort: 'medium', maxTokens: 12000, job: 'queue review' })).text);
  if (o.dry) {
    const copy = new Map(files);
    return { cands, moves: out.moves, log: out.log, did: applyReview(copy, today, cands, out.moves) };
  }
  let did: Record<string, string[]> = {};
  await change(env as never, (f) => {
    did = applyReview(f, today, cands, out.moves);
    const parts = [did.park.length && `parked ${did.park.length} (${did.park.join(', ')})`, did.up.length && `up ${did.up.join(', ')}`, did.down.length && `down ${did.down.join(', ')}`].filter(Boolean);
    const line = `- ${today} · queue review: ${parts.join('; ') || 'no changes'}${typeof out.log === 'string' && out.log.trim() ? `. ${out.log.trim().replace(/^- /, '')}` : ''}`;
    f.set(E.MEMORY, MD.logLine(f.get(E.MEMORY) ?? '', line));
    return '';
  });
  const said = [`${cands.length} looked at: ${did.park.length} parked, ${did.up.length} up, ${did.down.length} down`];
  await setMeta(env, 'job.keeper.review.month', month).run();
  await setMeta(env, 'job.keeper.review', JSON.stringify({ at: Date.now(), day: today, said, did })).run();
  return said;
}

// ---------- small words ----------
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmt = (d: string) => `${MO[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const monthName = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1];
