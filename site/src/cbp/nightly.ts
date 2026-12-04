// Chinese Brain Plus, Stage 6: the night job on Cloudflare (a Cron Trigger), which the Mac's chinese-nightly task did
// with words.py. Every morning at 5:30 in Taipei (10 pm until Dec 4, 2026), after the essay is marked:
//   1. what he marked in the Chinese Brain extension since last night, from his account, merged (brain.ts)
//   2. a finished test filed into test-log.tsv; answers the page couldn't grade are graded here (Sonnet)
//   3. the cards he carded filed, the card kit and the board's numbers rebuilt
//   4. a new test written (Opus) and sent when one is due and none is open, its lines voiced (Azure)
//   5. a snapshot of everything in R2 (`snap/<day>.json`)
// The essays, the weekly and monthly passes and the monthly test are jobs.ts.
// Each run's report is kept in meta (`nightly`), and the connector's `nightly` tool shows it.
import * as E from './engine.ts';
import * as ai from './ai.ts';
import { modelFor } from './settings.ts';
import { exportText, backPlan, freshPlan, taiForms, newForm, pickRecord, code, statusAt, type Item } from './brain.ts';
import { plan as marksPlan, essayToday, norm } from './essays.ts';
import { loadFiles, listDocs, getDoc, hex, today as taipeiToday } from './plus.ts';
import { keepMedia, lexicon } from './cards.ts';
import { segment } from './pinyin.ts';

/** The jobs and their models: tests are graded by Sonnet (his pick), written and essays corrected by Opus. */
// the defaults; Settings › AI can change the grader, the test writer and the essay marker (settings.ts, saved to his account)
export const GRADER = 'anthropic:claude-sonnet-5-5';
export const TEST_WRITER = 'anthropic:claude-sonnet-5-5'; // a test every day: Opus cost ~$0.25 a write (measured Nov 25), Sonnet half
export const ESSAY_MODEL = 'anthropic:claude-opus-5-5';
/** The last Thursday export the Mac merged (2026-11-19 15:33 in Taipei): the account takes over from there. */
const FIRST_SINCE = Date.parse('2026-11-19T07:33:00Z');

type Stmt = { bind(...v: unknown[]): Stmt; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
export type Env = {
  CBP: { prepare(sql: string): Stmt; batch(s: Stmt[]): Promise<unknown[]> };
  /** the release switches (production's flags table, staging too) */
  FLAGS?: { prepare(sql: string): Stmt };
  FILES: { put(k: string, v: ArrayBuffer | string, o?: { httpMetadata?: { contentType?: string } }): Promise<unknown>; get(k: string): Promise<{ body: ReadableStream } | null>; list(o: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string; uploaded: Date }[]; truncated: boolean; cursor?: string }>; delete(k: string | string[]): Promise<unknown> };
  AI?: { run(model: string, input: Record<string, unknown>): Promise<{ image?: string }> };
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;
  ANTHROPIC_API_KEY?: string;
  TODOIST_TOKEN?: string;
};
/** His Chinese Brain items changed after a sync sequence number (worker.js asks his account). */
export type Brain = ((since: number) => Promise<{ seq: number; more: boolean; items: Item[] }>) & {
  get?: (words: string[]) => Promise<Record<string, BrainWord | null>>;
  put?: (records: BrainWord[]) => Promise<unknown>;
  has?: (words: string[]) => Promise<Record<string, Record<string, unknown> | null>>;
};
type BrainWord = { w: string; s: 'fresh' | 'learning' | 'known'; p?: string; g?: string; added: number; updated: number; hist: { t: number; s: string }[]; looks: number; ctx: unknown[] };

/** His capture inbox, Todoist's "Chinese" project: each task a word → the queue (source Todoist); a question → a
 *  one-line answer on his board (board/data `answers`); then the task is closed. Unclear ones stay open. Sonnet reads
 *  them, and only when there are any. */
const TODOIST = 'https://api.todoist.com/api/v1';
export async function drainTodoist(env: Env, files: E.Files, day: string, said: string[], dry = false) {
  if (!env.TODOIST_TOKEN) return dry ? (said.push('No TODOIST_TOKEN.'), []) : [];
  const get = async (path: string) => {
    const r = await fetch(TODOIST + path, { headers: { Authorization: `Bearer ${env.TODOIST_TOKEN}` } });
    if (!r.ok) throw new Error(`Todoist ${r.status}`);
    return (await r.json()) as { results: Record<string, unknown>[]; next_cursor: string | null };
  };
  const projects = (await get('/projects?limit=200')).results;
  const p = projects.find((x) => /^chinese$|中文/i.test(String(x.name).trim()));
  if (!p) return said.push('! Todoist: no project named Chinese'), [];
  const tasks = (await get(`/tasks?project_id=${p.id}&limit=100`)).results;
  // a look only: what it would read, nothing called, nothing closed
  if (dry) return said.push(`Todoist: project "${String(p.name)}", ${tasks.length} open task(s)`, ...tasks.slice(0, 20).map((t) => `  ${String(t.content).slice(0, 80)}`)), [];
  if (!tasks.length) return [];
  const st = E.kwStatus(E.loadKw(files));
  const prompt = `Chris (learning Taiwanese Chinese, high A2) jots things into a Todoist list during his day. Read each and reply with only {"items": [{"id": string, "kind": "word" | "question" | "unclear", "word": string, "pinyin": string, "gloss": string, "lane": "Life" | "Taiwan", "answer": string}]}.
- word: a word or phrase he wants (in Chinese, or English he needed the Chinese for: give the Taiwan word). word in Traditional characters, pinyin with tone marks as said in Taiwan, gloss a few English words; lane Taiwan for slang, particles, idioms, else Life. Several words in one task: one item each, same id.
- question: something he asks (what does X mean, X vs Y, how do I say…): answer in one short line he can read on his board (Chinese words in Traditional characters, with pinyin), and give its word if it teaches one (else "").
- unclear: you can't tell what he meant; it stays in Todoist for him.

${tasks.map((t) => `${t.id}: ${String(t.content)}${t.description ? ` — ${String(t.description)}` : ''}`).join('\n')}`;
  const out = JSON.parse((await ai.text(env, GRADER, prompt, { effort: 'low', job: 'todoist' })).text.match(/\{[\s\S]*\}/)![0]) as { items: Record<string, string>[] };
  const words: [string, string][] = [], answers: { q: string; a: string; day: string }[] = [], done = new Set<string>();
  for (const it of out.items ?? []) {
    const t = tasks.find((x) => String(x.id) === String(it.id));
    if (!t || it.kind === 'unclear') continue;
    done.add(String(t.id));
    if (it.kind === 'question' && it.answer) answers.push({ q: String(t.content).slice(0, 200), a: it.answer.slice(0, 400), day });
    const w = E.key(String(it.word ?? ''));
    if (/^[\u3400-\u9fff]{1,8}$/.test(w) && st.get(w)?.[0] !== 'K') words.push([it.lane === 'Taiwan' ? 'Taiwan' : 'Life', `${w} · ${it.pinyin ?? ''} · ${String(it.gloss ?? '').replace(/·/g, ',')} · Todoist`]);
  }
  if (words.length) said.push('Todoist: ' + E.addWords(files, words, day).split('\n').join(' · '));
  for (const id of done) {
    const r = await fetch(`${TODOIST}/tasks/${id}/close`, { method: 'POST', headers: { Authorization: `Bearer ${env.TODOIST_TOKEN}` } });
    if (!r.ok) said.push(`! Todoist: couldn't close ${id} (${r.status})`);
  }
  said.push(`Todoist: ${done.size} of ${tasks.length} task(s) taken in${answers.length ? `, ${answers.length} answered on the board` : ''}`);
  return answers;
}

/** Chinese Brain two ways: what CBP changed (K or L from a test, an essay, a card, set_known) goes back to his account,
 *  so the extension and the Dashboard show the same. Per word the newer change wins: a change he made in the extension
 *  the same day or later stays (the merge already brought it here). Only words whose status changed since the last
 *  write-back are looked at. */
export async function writeBack(env: Env, brain: Brain, files: E.Files, day: string, now: number, said: string[], dry = false, full = false) {
  if (!brain.get || !brain.put) return;
  // full: every K and L, whatever its date (push/brain-back?full=1, a one-time reconcile); newer change still wins per word
  // two days back from the last run: a K the 5 am essay job dates yesterday still goes out after a run today (live.ts)
  const from = full ? '0000-00-00' : E.plus((await meta(env, 'brain_back_day')) ?? day, -2);
  const st = E.kwStatus(E.loadKw(files));
  // also every L inside its 14-day hold: if the extension marked it K, Plus's L goes back too (backPlan's `hold`)
  const holdFrom = E.plus(day, -14), cards = E.cardWords(files), hold = new Set([...st].filter(([w, [s, d]]) => s === 'L' && E.cmp(d, holdFrom) >= 0 && cards.has(w)).map(([w]) => w));
  const want = [...st].filter(([w, [s, d]]) => (s === 'K' || s === 'L') && (E.cmp(d, from) >= 0 || hold.has(w))).slice(0, full ? 5000 : 400);
  if (!want.length) return void (await setMeta(env, 'brain_back_day', day).run());
  // every 台/臺 form of each word: the extension keeps the dictionary's headword (臺北), Plus writes 台
  const forms = [...new Set(want.flatMap(([w]) => taiForms(w)))];
  const recs: Record<string, BrainWord | null> = {};
  for (let i = 0; i < forms.length; i += 400) Object.assign(recs, await brain.get(forms.slice(i, i + 400)));
  const lex = forms.length > want.length ? await lexicon(env as never).catch(() => null) : null;
  const plan = backPlan(want, recs, E.kwTimes(files), hold);
  const q = E.loadQueue(files);
  const out: BrainWord[] = plan.map(({ w, status, rec }) => {
    if (rec) return { ...rec, s: status, updated: now, hist: [...(rec.hist ?? []), { t: now, s: status }] };
    const e = q.find(w)[1] as { pinyin?: string; gloss?: string } | undefined;
    return { w: newForm(w, (f) => !!lex?.has(f)), s: status, ...(e?.pinyin ? { p: e.pinyin } : {}), ...(e?.gloss ? { g: e.gloss } : {}), added: now, updated: now, hist: [{ t: now, s: status }], looks: 0, ctx: [] };
  });
  if (full) {
    // the other way round: the extension changed it later than Plus did. Plus keeps only the day, so a change the same
    // Taipei day is a tie and Plus's status goes out (a lookup's 新 beside a K, Nov 2026); a later day is his own change
    // in the extension, which the nightly merge brings in (listed here to check)
    const day = (t: number) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
    const later = want.filter(([w]) => !plan.some((x) => x.w === w)).map(([w, [s, d]]) => [w, s, pickRecord(w, recs), d] as const).filter(([, s, r]) => r && code(r.s) !== s);
    const ties = later.filter(([, , r, d]) => day(statusAt(r!)) <= d), real = later.filter((x) => !ties.includes(x));
    for (const [, s, r] of ties) { const status = s === 'K' ? 'known' : 'learning'; out.push({ ...r!, s: status, updated: now, hist: [...(r!.hist ?? []), { t: now, s: status }] } as BrainWord); }
    said.push(`full: ${want.length} K/L checked, ${out.length} to write (${ties.length} same-day ties), ${real.length} changed later in the extension (${real.map(([w, s, r, d]) => `${w} ${s}@${d}→${code(r!.s)}@${day(statusAt(r!))}`).join(', ')})`);
  }
  if (dry) return void said.push(...out.slice(0, 300).map((x) => `${x.w} → ${x.s}${recs[x.w] ? ` (was ${recs[x.w]!.s}, set ${new Date(recs[x.w]!.updated).toISOString().slice(0, 10)})` : ' (new)'}`));
  for (let i = 0; i < out.length; i += 400) {
    const r = (await brain.put(out.slice(i, i + 400))) as { fail?: { message: string } };
    if (r?.fail) throw new Error(r.fail.message);
  }
  if (out.length) {
    said.push(`Chinese Brain ← CBP: ${out.length} word(s) (${out.slice(0, 12).map((x) => `${x.w} ${x.s === 'known' ? 'K' : 'L'}`).join(', ')}${out.length > 12 ? ' …' : ''})`);
  }
  await setMeta(env, 'brain_back_day', day).run();
}

/** Words he deleted in the extension, out of learn-next.md (freshBack's drops). */
export async function dropQueued(env: Env, files: E.Files, drop: string[], day: string) {
  const said: string[] = [], was = new Map(files), q = E.loadQueue(files);
  for (const w of drop) q.remove(w);
  q.save(files, day);
  await saveFiles(env, was, files, said);
  return said;
}

/** 新 both ways (his call, 2026-12-02): the words waiting in CBP's queue go to the extension as `fresh` when his account
 *  has never had them; one he deleted there leaves the queue. Returns the words to drop (the caller saves the queue). */
export async function freshBack(env: Env, brain: Brain, files: E.Files, now: number, said: string[], dry = false) {
  if (!brain.has || !brain.put) return [] as string[];
  const q = E.loadQueue(files);
  const queue = [...q.entries()].map(([, e]) => ({ w: e.word, p: e.pinyin || undefined, g: e.gloss || undefined })).slice(0, 400);
  if (!queue.length) return [];
  const forms = [...new Set(queue.flatMap((e) => taiForms(e.w)))];
  const has: Record<string, Record<string, unknown> | null> = {};
  for (let i = 0; i < forms.length; i += 400) Object.assign(has, await brain.has(forms.slice(i, i + 400)));
  const { add, drop } = freshPlan(queue, has, taiForms);
  const lex = add.some((e) => taiForms(e.w).length > 1) ? await lexicon(env as never).catch(() => null) : null;
  const out: BrainWord[] = add.map((e) => ({ w: newForm(e.w, (f) => !!lex?.has(f)), s: 'fresh', ...(e.p ? { p: e.p } : {}), ...(e.g ? { g: e.g } : {}), added: now, updated: now, hist: [{ t: now, s: 'fresh' }], looks: 0, ctx: [] }));
  if (dry) {
    said.push(`新 → Chinese Brain: ${out.length} (${out.slice(0, 20).map((x) => x.w).join(', ')}${out.length > 20 ? ' …' : ''})`, `deleted there, leave the queue: ${drop.length} (${drop.slice(0, 20).join(', ')})`);
    return [];
  }
  for (let i = 0; i < out.length; i += 400) {
    const r = (await brain.put(out.slice(i, i + 400))) as { fail?: { message: string } };
    if (r?.fail) throw new Error(r.fail.message);
  }
  if (out.length) said.push(`新 → Chinese Brain: ${out.length} word(s) (${out.slice(0, 12).map((x) => x.w).join(', ')}${out.length > 12 ? ' …' : ''})`);
  if (drop.length) said.push(`deleted in Chinese Brain, out of the queue: ${drop.join(', ')}`);
  return drop;
}

/** His Chinese Brain marks since the last read, merged into `files` (not saved). Null when his account couldn't be read.
 *  The caller saves the files and then moves the cursor (`brain_seq`, `brain_at`) to the returned `seq` and `now`. */
export async function readMarks(env: Env, brain: Brain, files: E.Files, day: string, said: string[]) {
  let seq = Number(await meta(env, 'brain_seq')) || 0;
  const since = Number(await meta(env, 'brain_at')) || FIRST_SINCE;
  const now = Date.now();
  try {
    const items: Item[] = [];
    for (let more = true, n = 0; more && n < 60; n++) {
      const page = await brain(seq);
      items.push(...page.items);
      seq = page.seq;
      more = page.more;
    }
    const kw = E.kwStatus(E.loadKw(files));
    const ex = exportText(items, since, now, (w) => kw.get(E.key(w))?.[0] ?? null);
    if (ex.count) {
      let name = `imported/chinese-brain-${day}.tsv`;
      for (let n = 2; files.has(name); n++) name = `imported/chinese-brain-${day}-${n}.tsv`;
      files.set(name, ex.text);
      said.push(`Chinese Brain: ${ex.count} words`, ...E.merge(files, [ex.text], day).map((l) => '  ' + l));
    }
    return { seq, now, count: ex.count };
  } catch (e) {
    said.push(`! Chinese Brain not read: ${(e as Error).message}`);
    return null;
  }
}

/** The files the merge of his Chinese Brain marks writes: the brain cursor moves only when none was refused. */
export const MERGE_FILES = [E.KW, E.KW_TIMES, E.LN];
export const cursorMayAdvance = (refused: string[]) => !refused.some((n) => MERGE_FILES.includes(n) || n.startsWith('imported/'));

export const meta = async (env: Env, k: string) => (await env.CBP.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first<{ v: string }>())?.v ?? null;
export const setMeta = (env: Env, k: string, v: string) => env.CBP.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, v);

// ---------- writing back ----------
/** The files that changed, written only where nobody else changed them since they were read (else reported). */
export async function saveFiles(env: Env, before: E.Files, after: E.Files, said: string[], refused: string[] = []) {
  const at = Date.now(), stmts: Stmt[] = [];
  const shas = new Map((await env.CBP.prepare('SELECT name, sha FROM files').all<{ name: string; sha: string }>()).results.map((r) => [r.name, r.sha]));
  for (const [name, text] of after) {
    const was = before.get(name);
    if (was === text) continue;
    if ((shas.get(name) ?? null) !== (was === undefined ? null : await hex(was))) {
      said.push(`! ${name} changed while the nightly ran: not written (runs again tomorrow)`);
      refused.push(name);
      continue;
    }
    if (was !== undefined) stmts.push(env.CBP.prepare('INSERT INTO history (col, id, data, at) VALUES (?, ?, ?, ?)').bind('file', name, was, at));
    stmts.push(env.CBP.prepare('INSERT INTO files (name, text, sha, updated) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET text = excluded.text, sha = excluded.sha, updated = excluded.updated').bind(name, text, await hex(text), at));
  }
  for (let i = 0; i < stmts.length; i += 40) await env.CBP.batch(stmts.slice(i, i + 40));
  return stmts.length;
}

/** One document set (or merged in), its replaced version kept in history. */
export async function putDoc(env: Env, col: string, id: string, data: Record<string, unknown>, op: 'set' | 'update' = 'set') {
  const row = await env.CBP.prepare('SELECT data, updated FROM docs WHERE col = ? AND id = ?').bind(col, id).first<{ data: string; updated: number }>();
  const next = op === 'update' && row ? { ...JSON.parse(row.data), ...data } : data;
  const text = JSON.stringify(next), at = Date.now();
  const stmts: Stmt[] = [];
  if (row) stmts.push(env.CBP.prepare('INSERT INTO history (col, id, data, at) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM history WHERE col = ? AND id = ? AND at > ?)').bind(col, id, row.data, row.updated, col, id, at - 600_000));
  stmts.push(env.CBP.prepare('INSERT INTO docs (col, id, data, sha, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT (col, id) DO UPDATE SET data = excluded.data, sha = excluded.sha, updated = excluded.updated').bind(col, id, text, await hex(text), at));
  await env.CBP.batch(stmts);
  return next;
}

// ---------- Claude's jobs ----------
const json = (t: string) => {
  const m = t.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no JSON in the answer');
  return JSON.parse(m[0]);
};

/** The board's grading prompt (board/js/test.js gradePrompt), word for word: the answers the page couldn't grade are
 *  graded here the same way. Change both together. */
const overlayText = (it: Record<string, any>) => (it.overlay ? [it.overlay.title, it.overlay.text, it.overlay.sig].filter(Boolean).join(' ') : '');
export function gradePrompt(s: { it: Record<string, any>; a: Record<string, any>; retry: boolean; photo?: boolean }) {
  const it=s.it, a=s.a, r=s.retry, ask=(r?a.ask:it.ask)||'';
  const english=/english/i.test(ask), listen=!r&&it.kind==='listen', hear=!r&&it.hear, read=!r&&it.read;
  const tgt=listen?`understanding the exchange he heard (it is built around ${it.target}, which he doesn't have to say)`:it.target;
  return `You grade one answer in Chris's Taiwanese Chinese test. He is high A2, lives in Taipei, and answers by voice through speech-to-text.
Reply with only this JSON: {"result": "pass" | "partial" | "fail" | "none", "natural": string, "why": string, "followup": string}

The target: ${tgt}
The situation he answered: ${ask}${hear?`
The line he heard: ${it.hear}`:''}${read?`
The line he read: ${it.read}`:''}${it.overlay&&!r?`
The text in front of him (real text, the part to read): ${overlayText(it)}`:''}${it.img&&!r?`
${s.photo?'The attached photo is exactly what he is looking at: grade anything he describes against it.':'He is looking at a photo: '+(it.alt||'')}`:''}
${r?'This is a second try in a new situation: grade it against this situation only.':`What a clean answer shows: ${it.check}
A model answer: ${it.model}`}
His answer: ${a.answer}

The result is about the target, nothing else:
- pass: the target is right and he did what the situation asked.
- partial: he has the target but not all of it: right in one half and missing in the other, the right word in a slightly wrong spot (卻 before the subject), a part the situation explicitly asks for (a second question, "then…", both halves) missing.
- fail: the target itself is wrong every time he uses it (wrong word order, wrong meaning, broken into pieces), or he didn't do what was asked: a question where a statement was asked, English where Chinese was asked.
- Another correct way to use the target (份 for a portion where the check expects 碗) is not a miss.
- none: no evidence either way: he said it another way (a synonym or paraphrase, even a natural one), or used it where he couldn't go wrong. This holds even if the check above calls a synonym a fail.
- Details outside the target never lower the result: 你 for 您, a different but fine word for a side detail, a setup detail he left out, a small slip elsewhere. Those go in why, if they matter.${listen?`
- A listening drill: what counts is whether he understood what was really said (often in other words than the question uses). Going by an echoed word but getting the meaning wrong is a fail. Clumsy Chinese that shows he understood is a pass, whatever words he picks; a side detail misheard while the main points are right is a partial; an answer in English that shows he understood is a partial.`:hear?`
- He heard the line: pass means his reply shows he understood "${it.target}" in it. Repeating the word back without showing what it means is none.`:''}${read?`
- A reading item: pass means his English shows he understood "${it.target}" in the line; getting it wrong is a fail.`:''}
- Speech-to-text picks characters by sound: grade what he said, not the characters (在/再, 的/得, 他/她, 八哥 for 八個, 包包 for 寶寶, 不一件 for 不建議). Read it aloud in your head (回答 huídá can hide 會打 huì dǎ); when a slip hides what he meant, grade what he meant and start why with "Likely meant …".
- No real attempt (he says he can't see or hear it, or answers something else entirely): none.

natural: ${english?'the situation asks for English, so a plain-English version of what the line says. English only.':`his own sentence, fixed. Start from his words and change only what is wrong or clearly unnatural in Taiwan; keep his order, his words and his tone where they work (想到就運動 stays; casual stays casual). Never keep a mistake, never change what he meant or who does what, never add a sentence, reason or detail he didn't say (fixing a number he got wrong is fine). 你 to friends, coworkers and anyone his age; 您 only to elders and in service. Taiwan usage (禮拜, 台, 計畫, 傳訊息, 很 + adjective). Use words from his answer, the situation or the model, or plain everyday words; never a rarer word he didn't reach for. One or two short sentences, Traditional characters, Chinese punctuation (，。？！), never , . ? !
If he made no real attempt, natural is the model answer.`}
why: at most two short plain-English sentences (about 30 words), friendly, never blaming. Say the one thing to fix first, with the frame to use (要先 + verb, 兩碗 + noun); then, if there is room, one more slip that matters: above all one of his known leaks (English word order: who you do it with and when go before the verb, how long goes after it; 先/跟 after 要/會/想; measure words for dishes; 又 vs 再; dropping half the ask). No grammar terms, no label before the point. Empty for a clean pass with nothing worth saying.
followup: ${r?'always ""':`only when result is none: a new everyday situation in English where the target is the only natural answer, never naming the target or a synonym of it.${read?` The target is read here, not said: the followup holds a new short written line in characters with the target in it (a sign, a message), then "Tell me in English what it says".`:''} Otherwise ""`}.

Examples of the calls (other items, not this one):
- Target 心意. Situation: tell her it's only a small token and ask her to please take it. He: 這只是小心意 → partial (心意 right, the asking half missing). natural: 阿姨，這只是一點小心意，請您收下。 why: 心意 is right. Then ask her to take it: 請您收下.
- Target 關節. Situation: tell 伯母 which part of 阿嬤 hurts and when. He: 您的膝蓋哪裡會痛啊？ → fail (a question where he had to tell). why: Tell her, don't ask: 阿嬤膝蓋的關節早上會痛.
- Target 受傷. Situation: say she hurt her leg dancing last night. He: 她昨天晚上把她的腿弄傷了。 → none (弄傷 is a fine way to say it, so no evidence on 受傷). natural: 她昨天晚上把腿弄傷了。 why: 弄傷 works. With 受傷 it's 腿受傷了.
- Target 效果. Situation: ask 阿嬤 whether she has seen any difference from the walking. He: 膝蓋還是會痛，但是你有看到什麼效果嗎？ → pass (效果 right; 你 for 您 is a side note). why: To 阿嬤, say 您.

Reply with the JSON only.`;
}

/** The last {...} in a reply that reads as a grade (a model that corrects itself writes two). */
export function lastGrade(t: string): Record<string, unknown> | null {
  const m = String(t ?? '').match(/\{[^{}]*\}/g) ?? [];
  for (let i = m.length - 1; i >= 0; i--) {
    try {
      const o = JSON.parse(m[i]);
      if (o && o.result) return o;
    } catch {}
  }
  return null;
}
/** Chinese punctuation in a mostly-Chinese line, by code (the board's QZ_punct). */
export function zhPunct(t: string) {
  const s = String(t ?? '').replace(/\s/g, '');
  if (!s.length || (s.match(/[㐀-鿿]/g) ?? []).length / s.length < 0.6) return String(t ?? '');
  return String(t).replace(/\s*,\s*/g, '，').replace(/\s*\?\s*/g, '？').replace(/\s*!\s*/g, '！').replace(/\s*;\s*/g, '；').replace(/([㐀-鿿])\s*:\s*/g, '$1：').replace(/\.(?=\s|$|[㐀-鿿])\s*/g, '。');
}

/** An answer the test page couldn't grade (it was offline, the call failed): graded the same way here. */
async function gradeOne(env: Env, it: Record<string, unknown>, a: Record<string, unknown>) {
  const out = lastGrade((await ai.text(env, await modelFor(env, 'grade-model'), gradePrompt({ it, a, retry: a !== it }), { effort: 'medium', job: 'grading' })).text);
  const r = String(out?.result ?? '').toLowerCase();
  if (!out || !E.RESULTS.includes(r)) throw new Error('no result');
  return { result: r, natural: zhPunct(String(out.natural ?? '')), why: String(out.why ?? '') };
}

/** What a test is written from: his rules (chinese.md Part 1, Tests and Voice), where he is (Part 3), the plan. */
function testPrompt(files: E.Files, today: string, plan: string) {
  const md = files.get(E.MEMORY) ?? '';
  const part = (a: string, b: string) => {
    const i = md.indexOf(a), j = b ? md.indexOf(b, i + 1) : -1;
    return i < 0 ? '' : md.slice(i, j < 0 ? undefined : j).trim();
  };
  const st = E.kwStatus(E.loadKw(files));
  const known = [...st].filter(([, [s]]) => s === 'K').map(([w]) => w).join(' ');
  const learning = [...st].filter(([, [s]]) => s === 'L').map(([w]) => w).join(' ');
  const rows = E.readLog(files).filter((r) => E.TEST_KINDS.includes(r.kind)).slice(-40).map((r) => `${r.date}\t${r.target}\t${r.result}\t${r.note}`).join('\n');
  const sp = E.sprintFile(files, today);
  const short = /A comeback after missed days/.test(plan);
  return `You write Chris's Chinese test for today. One comes every day and should take him about ten minutes; it goes straight onto his page and nobody checks it first, so follow every rule.

${part('### Tests', '### Voice')}

${part('### Voice', '### Hard rules')}

Today's test, item by item (code chose and counted these from the test log; write every numbered line, nothing more):
${plan}
${sp ? `\nThe sprint on now (${sp}):\n${files.get(sp)}\n` : ''}
Where he is now:
${part('## 3 · Where he is', '### What he knows')}

Words he knows (K) — build every prompt and model answer from these, plus the targets: ${known}
Words he is learning (L): ${learning}

His last test results (date, target, result, his answer → natural), so no scenario repeats one he already passed:
${rows}

${short ? 'This is a comeback test after days he missed: one item per retest in the plan, nothing else (no listening drill, no TOCFL item). Keep each ask simple.\n\n' : `One item per numbered plan line, no more, no fewer. A READ line is a reading item, never a situation he answers by speaking. How to write the LISTEN and TOCFL lines:
- A listening drill (kind "listen"). hear: a 2–3 line exchange between two people, each line on its own line starting with the speaker's voice letter and a colon ("f: …", "m: …", "g: …"; two different voices), everyday Taiwan speech at his level, built around one of the plan's words where it fits (target: that word, else "listening"). ask: an English question about what was said, which he answers in Chinese. Each drill has one echo trap and one paraphrase: the ask offers something that repeats a word he heard but is wrong, as a choice he confirms or rejects ("Did she say she'd come?", "Was it the bus or the MRT?"), never as a fact the question takes for granted ("Why did he agree?" when he refused can't be answered), and the right answer is said in the exchange in other words than the ask uses (他說不行 in the exchange, "did he agree?" in the ask). check: what shows he understood; an answer that just repeats the echoed word is a fail. Never hint at the trap in the ask (no "careful", no second question pointing at it).
- A TOCFL Band B item (kind "tocfl"; his TOCFL is ${E.TOCFL_DATE}), in the exam's format: single choice, four options in Traditional characters, a question in Chinese as the exam asks it. Mix the types: a cloze (read: a short paragraph, 60–120 characters, with one blank written （　）; ask: 請選出最適合的詞), reading comprehension (read: a notice, message, ad or short article of 60–150 characters; ask: a question about it), listening (hear: a dialogue in the voice-letter format above, or one speaker's short passage; ask: the question; the choices are shown on screen). Write your own; never copy a real exam's question. The three wrong choices always include a near-word (a word like the right one in characters or meaning that is wrong here: 經過/經驗, 本來/原來) and an echo (repeats a word from the passage but says something it doesn't). Fields: choices (the four), key (the right one's index 0–3, varied), target (one of the plan's words when the item tests it, else "TOCFL reading" or "TOCFL listening"), model (the right choice), check (why it's right and what each trap is), explain (one short English line he sees after answering), label, kind.
`}${/kind (lesson|drill) /.test(plan) ? `How to write the LESSON and DRILL lines (a leak he keeps failing: taught today, then drilled on spaced days until it holds):
- The lesson (kind "lesson") is the first item. He reads it, presses Next, and its drill items follow. Fields: label (two to four words, like "How long goes after"), kind, target (the leak's name exactly), rule, pull, pairs. No ask, model or check. It reads in under a minute.
  - rule: the rule in one or two short plain-English sentences (30 words at most), the way a friend would put it, with one tiny Chinese example inside. He has no grammar background: no terms beyond "verb" (never complement, aspect, particle, clause, object, modal, separable); show it with the words instead.
  - pull: one short sentence on why English pulls him the other way, quoting the English he thinks in.
  - pairs: 3–4 of his own misses from the plan line, as [wrong, right], each cut down to the few words around where they differ (both sides the same span). Only from that list; never invent or improve the wrong side.
- A drill item (kind "drill", target the leak's name exactly) is a SAY item like the others (label, ask, model, check): a one-line everyday situation where only this structure answers naturally, each one different from the others in the way its plan line says. One clear situation per ask, every detail in it pointing at the same answer. The model uses the structure exactly as the lesson teaches it (never a way around it, like 一個小時都沒睡 for a length). The line marked OPEN gets "open": true. check: what a clean answer shows; an answer that avoids the structure is none.
` : ''}${/kind order /.test(plan) ? `How to write the ORDER lines (Order it: he reads the English, gets the sentence's tiles shuffled and taps them into order; code grades it against the orders you accept, so the tiles must leave no doubt):
- First write the sentence the way a Taiwanese friend would actually say it, then cut it. A NEW everyday sentence from his life in Taipei, on a topic no other item in this test uses, never one of his misses or a sentence from his last results. Never add words to force the pattern (no 在那裡 after a place already said); 來 only when the speaker is there now, else 去.
- It uses the plan line's pattern so that English order is a wrong answer he can build from the tiles: the length after the verb (睡了 · 八個小時), 跟 + person before the verb, the time word before the verb, 在 + place before the verb.
- Only words he knows or is learning (the lists above) and plain everyday words; 10–20 characters.
- tiles: the sentence cut into 5–6 tiles in the right order, no punctuation, with at least two real choices of where a tile goes. The verb, the length, the time word, 在 + place and 跟 + person are each their own tile, so the English-order mistake can be built. Nothing on a tile may pin its neighbor: no tile starts or ends in 的 (兩個小時的 or 的湯 shows which tile goes next to it), and 嗎, 呢 or 吧 at the end is a tile of its own. For a length with an object, write it without 的: a verb with no object (待了 · 三個小時, 睡了 · 八個小時) or the verb said twice (煮湯 · 煮了 · 三個小時). 都, 也, 就, 還, 很, 再, 又 stay joined to the word they go with unless the pattern is about that word (先 in 要先).
- also: go through every other order of the tiles and list each one a Taiwanese speaker would say just as naturally (an adverb phrase that can also follow the verb, like 吃飯都在學校旁邊), as arrays of the same tiles; [] when there is none. A place or time put before the subject for emphasis doesn't count. The subject and a time word at the start (我昨天 / 昨天我) are accepted by code. More than two others: cut the tiles differently.
- Two ORDER lines in one test use different frames (not both 我 + time + 在 + place + verb), different people and different places.
- ask: the meaning in plain English, one line, the way he'd think it. No Chinese.
- explain: one short English line he sees after a miss, with the frame (How long goes after the verb: 睡了八個小時).
- label, kind "order", target (the plan line's leak name exactly). Nothing else: code builds the model from the tiles.
` : ''}Mix the targets so he has to choose: where two targets (or a target and a word he knows) compete for the same slot (又 / 再, 經過 / 路過, 過 / 了), put them in different situations next to each other, each one's situation making only one of them right. Vary the situations: a message someone sends him, a question a local asks, something he's standing in front of. One item per target, as far as they fit; keep at least one word-order item.

Taiwan, not the Mainland, in every line he hears, reads or is shown: ${part('**Taiwan usage.**', '**Typing slips**').replace('**Taiwan usage.**', '').trim()}

Each item is a JSON object:
- label: a short name for the situation in its ask (the same place and the same people), never the target
- kind: new, old, leak, burst, drill or lesson, as the plan says (a learning word is old; the word that holds is old), or listen / tocfl / order as above
- target: the word, or the tracked item's name exactly as the plan writes it
- ask: the situation in English, at most about 35 words: who he is with, what just happened, what he wants to get done. One thing to do, or two when finishing both halves is the point. Plain English, the way anyone would put the situation: "you play basketball every Saturday" is fine. Never the Chinese target or a Chinese sentence, never a riddle or a gloss that describes the word instead of saying it ("the game with the orange ball", "the person who pays you for your video work", "(the open wound on the skin)"), and never a script of what he says ("say that your body's overall condition is not good"): give the situation and the goal; he finds the words.
- hear (optional): a line a local says, in Traditional characters, which the page speaks before he answers; it may hold the target. With it, voice: "m" for an 阿伯, "g" for an 阿嬤 or a young woman, "f" for an 阿姨
- read (optional): a written line he reads (a sign, a notice, a message), in characters; it may hold the target; the ask then says "Tell me in English what it says". An ask about something written always has its read line.
- model: the short answer a Taiwanese friend would give, matching every fact in the ask, in Traditional characters (in English when the ask asks for English). Only words he knows or is learning (the lists above), the target, and words from the ask, hear or read line.
- check: what a clean answer shows, and which near-misses are partial or none. A synonym or paraphrase in place of the target is none, never fail.

Reply with only {"items": [...]}.`;
}

/** A line read by an Azure Taiwan voice: m an 阿伯 (YunJhe), g HsiaoYu, else an 阿姨 (HsiaoChen). */
const TEST_VOICES: Record<string, string> = { m: 'zh-TW-YunJheNeural', g: 'zh-TW-HsiaoYuNeural', f: 'zh-TW-HsiaoChenNeural' };
/** Azure's own pauses run ~1 s at every 。 and between lines: shorter, measured on the Cards page (cards.ts PAUSES:
 *  a 2-line exchange 9.6 s → 6.6 s). A TOCFL listening item keeps a slightly longer sentence pause, as the exam's
 *  recordings do. */
const pauses = (sentence: string) => `<mstts:silence type="Sentenceboundary-exact" value="${sentence}"/><mstts:silence type="Leading-exact" value="0ms"/><mstts:silence type="Tailing-exact" value="80ms"/>`;
/** An exchange written "f: …\nm: …" is voiced line by line, each in its speaker's voice, as one recording (MP3 frames
 *  join end to end), ~150 ms between speakers. */
export async function sayLines(env: Env, text: string, who?: unknown, exam = false) {
  const parts = text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => /^([mfg])\s*[:：]\s*(.+)$/.exec(l));
  if (parts.length < 2 || parts.some((m) => !m)) return say(env, text, who, exam);
  const bufs = [];
  for (const [i, m] of parts.entries()) bufs.push(new Uint8Array(await voice(env, m![2], m![1], exam, i === 0 ? 150 : 0, 150)));
  const all = new Uint8Array(bufs.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of bufs) (all.set(b, at), (at += b.length));
  return keepMedia(env as never, all.buffer, 'audio/mpeg');
}
export async function say(env: Env, text: string, who?: unknown, exam = false) {
  return keepMedia(env as never, await voice(env, text, who, exam), 'audio/mpeg');
}
async function voice(env: Env, text: string, who?: unknown, exam = false, lead = 150, tail = 200) {
  if (!env.AZURE_SPEECH_KEY || !env.AZURE_SPEECH_REGION) throw new Error('No voice key.');
  const x = text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
  const r = await fetch(`https://${env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: { 'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3', 'User-Agent': 'chinese-brain-plus' },
    body: `<speak version="1.0" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="zh-TW"><voice name="${TEST_VOICES[String(who)] ?? TEST_VOICES.f}">${pauses(exam ? '350ms' : '220ms')}${lead ? `<break time="${lead}ms"/>` : ''}${x}${tail ? `<break time="${tail}ms"/>` : ''}</voice></speak>`,
  });
  if (!r.ok) throw new Error(`voice: ${r.status}`);
  return r.arrayBuffer();
}

/** A scene photo for a test item: {gen: "what it shows"} drawn by FLUX on Workers AI (free), or {commons: "File
 *  title.jpg"} a real photo from Wikimedia Commons. Image models garble Chinese, so a scene carries no text. */
export async function scene(env: Env, s: { gen?: string; commons?: string }) {
  if (s.commons) {
    const t = s.commons.replace(/^File:/, '').replace(/ /g, '_');
    const r = await fetch(`https://commons.wikimedia.org/w/index.php?title=Special:Redirect/file/${encodeURIComponent(t)}&width=1400`, { headers: { 'User-Agent': 'ChineseBrainPlus/1.0 (https://chinese.cristianbagrin.com; test photos)' } });
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').startsWith('image/')) throw new Error(`commons: ${r.status}`);
    return keepMedia(env as never, await r.arrayBuffer(), r.headers.get('Content-Type')!);
  }
  if (!s.gen || !env.AI) throw new Error('scene: nothing to draw with');
  const out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: s.gen + ' Candid smartphone photo, natural light, realistic, Taiwan. No legible text anywhere: signs, cups and papers are blank or blurred.', steps: 8 });
  if (!out.image) throw new Error('scene: no picture');
  const bin = atob(out.image), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return keepMedia(env as never, b.buffer, 'image/jpeg');
}

/** Voices and photos for every item that needs them and doesn't have them yet. */
export async function media(env: Env, doc: { items?: Record<string, unknown>[] }, said: string[]) {
  for (const it of doc.items ?? []) {
    try {
      if (it.hear && !it.audio) it.audio = await sayLines(env, String(it.hear), it.voice, it.kind === 'tocfl');
      if (it.scene && !it.img) it.img = await scene(env, it.scene as { gen?: string; commons?: string });
    } catch (e) {
      said.push(`! ${it.label}: ${(e as Error).message}`);
    }
  }
}

/** The plus.drill switch, for the CBP owner (the account with plus.write, as ownerBrain in worker.js) or everyone. */
export async function drillOn(env: Env) {
  if (!env.FLAGS) return false;
  const r = await env.FLAGS.prepare("SELECT 1 AS on1 FROM flags WHERE flag = 'plus.drill' AND (who = '*' OR who = (SELECT who FROM flags WHERE flag = 'plus.write' AND who != '*' ORDER BY at, who LIMIT 1)) LIMIT 1").first<{ on1: number }>();
  return !!r;
}

/** The plus.play switch (Order it, the clean run, a leak beaten), for the CBP owner or everyone, as drillOn. */
export async function playOn(env: Env) {
  if (!env.FLAGS) return false;
  const r = await env.FLAGS.prepare("SELECT 1 AS on1 FROM flags WHERE flag = 'plus.play' AND (who = '*' OR who = (SELECT who FROM flags WHERE flag = 'plus.write' AND who != '*' ORDER BY at, who LIMIT 1)) LIMIT 1").first<{ on1: number }>();
  return !!r;
}

/** Write the next test, check it the way words.py send did (twice at most), voice it. drill: the plus.drill switch
 *  (read when not given; try-test forces it with ?drill=1); play: plus.play the same way (?play=1). */
export async function writeTest(env: Env, files: E.Files, today: string, said: string[], o: { refresh?: { id: string; missed: number }; force?: boolean; drill?: boolean; play?: boolean } = {}) {
  const short = (o.refresh?.missed ?? 0) >= E.COMEBACK_AFTER;
  const drill = o.drill ?? (await drillOn(env).catch(() => false));
  const play = o.play ?? (await playOn(env).catch(() => false));
  const slots = E.planItems(files, today, { short, drill, play });
  const plan = E.planText(files, today, slots, { short, drill, play });
  let problems: string[] = [];
  // A refused first try is not written again from scratch: the second try continues the same conversation, so the long
  // prompt is read back from the cache (5% of the price) and the writer sends only the items it fixed (E.patchItems).
  // On Dec 4 a full rewrite for one refused item cost as much as the test itself.
  const model = await modelFor(env, 'test-model');
  const msgs: Exclude<ai.Input, string> = [{ role: 'user', content: [{ type: 'text', text: testPrompt(files, today, plan), cache: true }] }];
  let prev: Record<string, unknown>[] = [];
  for (let tries = 0; tries < 2; tries++) {
    const raw = (await ai.text(env, model, msgs, { effort: 'medium', maxTokens: 24000, job: 'daily test' })).text;
    const out = json(raw);
    const doc: { items: Record<string, unknown>[]; id?: string; missed?: number } = { items: tries ? E.patchItems(prev, out) : Array.isArray(out.items) ? out.items : [] };
    // a lesson's pairs and a drill's open item are set right by code, not asked again
    said.push(...E.drillRepair(files, doc));
    // Order it: tiles cleaned, the model, the accepted orders and the deal set by code; a retest a pass retires, marked
    said.push(...E.orderRepair(doc));
    if (play) E.stampBeat(files, doc);
    problems = E.testProblems(files, doc, !!o.refresh || !!o.force);
    // on the last try an Order it that still fails its checks is left out, never the whole test
    if (tries === 1 && problems.length) {
      said.push(...E.orderDrop(doc, problems));
      problems = E.testProblems(files, doc, !!o.refresh || !!o.force);
    }
    // the plan left out or bent: refused once; on the last try a test still goes out, with what it missed reported
    const missed = [...E.planProblems(slots, doc), ...E.repeatProblems(files, doc)];
    // a model answer that hands him words he never learned: fixed when the test is written again anyway, else reported
    // (not worth a second write on its own: the graded natural replaces the model once he answers)
    const lex = await lexicon(env as never).catch(() => null);
    const unknown = lex ? E.modelNewWords(files, doc, (t) => segment(lex, t), (w) => lex.has(w)) : [];
    // in Order it the tiles are all he sees: a word he never learned there is refused once, like a plan line left out
    const orderNew = unknown.filter((u) => doc.items[Number(/^item (\d+)/.exec(u)?.[1]) - 1]?.kind === 'order');
    if (tries === 0) missed.push(...orderNew);
    else if (orderNew.length) said.push(...E.orderDrop(doc, orderNew));
    if (problems.length || (missed.length && tries === 0)) {
      problems = [...problems, ...missed, ...unknown.map((u) => `${u}: use words he knows`)];
      said.push(`(first try refused: ${problems.join('; ')})`);
      prev = doc.items;
      msgs.push({ role: 'assistant', content: raw }, { role: 'user', content: `Code refused this test: ${problems.join('; ')}. Fix exactly that and nothing else. Item numbers count from 1 in the test as you sent it. Reply with only {"fix": {"<item number>": <the whole corrected item, or null to drop it>}, "add": [<any missing items, in full>]}; items you don't name stay as they are.` });
      continue;
    }
    if (missed.length) said.push(`! sent with: ${missed.join('; ')}`);
    if (unknown.length) said.push(`! ${unknown.join('; ')}`);
    // a test he didn't open is replaced in place: the same id, today's items, how many days it has waited
    if (o.refresh) Object.assign(doc, { id: o.refresh.id, missed: o.refresh.missed });
    const sent = E.sendTest(files, doc, today);
    await media(env, sent, said);
    said.push(`${o.refresh ? `refreshed test ${sent.id} (${o.refresh.missed} day(s) not opened${short ? ', a short comeback' : ''})` : `sent test ${sent.id}`}: ${sent.items.map((it) => it.label).join(' · ')}`);
    return sent;
  }
  said.push(`! test not sent: ${problems.join('; ')}`);
  return null;
}

// ---------- the night ----------
/** The 5:30 am run does everything (his calls: 2026-12-03 "I wanna wake up to a new test"; 2026-12-04 the 10 pm run
 *  folded in). `testOnly`: the finished test filed and a test written, nothing else; `noTest`: everything but the test. */
export async function nightly(env: Env, brain: Brain | null, o: { day?: string; noTest?: boolean; testOnly?: boolean } = {}) {
  if (o.testOnly) brain = null;
  const day = o.day ?? taipeiToday();
  const said: string[] = [];
  const before = await loadFiles(env as never);
  const files: E.Files = new Map(before);
  const boardData = (await getDoc(env as never, 'board', 'data')) ?? {};
  files.set(E.BOARD_DATA, JSON.stringify(boardData));
  before.set(E.BOARD_DATA, files.get(E.BOARD_DATA)!); // not a file of its own any more: the document is the truth

  // 1. Chinese Brain (the same step runs within seconds of any change, live.ts; this is the nightly's safety net)
  const marks = brain ? await readMarks(env, brain, files, day, said) : null;
  if (!marks) brain = null;
  const now = marks?.now ?? Date.now();

  // 2. the finished test
  const test = (await getDoc(env as never, 'board', 'test')) as Record<string, unknown> | null;
  let testUpdate: Record<string, unknown> | null = null;
  if (test?.done && !test.filed) {
    const r = E.ingest(files, test, day);
    said.push(...r.said);
    for (const { item, a } of r.open) {
      try {
        const g = await gradeOne(env, item, a);
        Object.assign(a, g);
        const row = { date: String(a.at || test.done || day).slice(0, 10), target: String(item.target), kind: String(item.kind), result: g.result, note: (item.kind === 'drill' && item.open ? 'open: ' : '') + `${a.answer}` + (g.natural && g.natural !== a.answer ? ` → ${g.natural}` : '') };
        // a miss opens its retest with the item's model answer as the right form
        said.push(E.logRows(files, [...(E.formless(files, [row]).length ? [{ date: row.date, target: row.target, kind: 'form', result: '-', note: E.itemForm(item, a) }] : []), row]));
      } catch (e) {
        said.push(`! couldn't grade ${item.target}: ${(e as Error).message}`);
      }
    }
    if (r.graded) {
      E.appendLog(files, [r.graded]);
      said.push(`filed test ${test.id} (${r.graded.note})` + (test.title ? ' · a monthly test: its lessons go into monthly-test.md' : ''));
    }
    testUpdate = { items: test.items, filed: day };
  }

  // 2b. his Todoist capture inbox
  const answers = o.testOnly ? [] : await drainTodoist(env, files, day, said).catch((e) => (said.push(`! Todoist not read: ${(e as Error).message}`), []));

  // 3. cards, the kit, the numbers
  const docs = async (col: string) => Object.fromEntries((await listDocs(env as never, col)).map((d) => [d.id, d.data]));
  if (!o.testOnly) said.push(...E.fileCards(files, await docs('cards'), await docs('notes'), day));
  // the card rules live in chinese.md: without it, the kit stays as it is
  const kit = files.has(E.MEMORY) && !o.testOnly ? E.kit(files, day) : null;

  // 4. a test, when one is due
  const rows = E.readLog(files);
  // a test every day; one he hasn't touched is refreshed in place (never two at once); one he's in the middle of stays
  const waiting = E.waitingTest(rows);
  const open = waiting && test?.id === waiting ? test : null;
  const touched = !!open && ((open.items as Record<string, unknown>[]) ?? []).some((it) => it.answer);
  let sent = null;
  const fail = (e: unknown) => (said.push(`! test not written: ${(e as Error).message}`), null);
  if (o.noTest) said.push(waiting ? `test ${waiting} is waiting` : 'no test (asked)');
  else if (!waiting) sent = await writeTest(env, files, day, said).catch(fail);
  // the monthly test (it has a title) stands in for the daily ones for three nights before a daily takes its place
  else if (open && !touched && open.sent !== day && !(open.title && E.cmp(E.plus(String(open.sent), 3), day) > 0)) sent = await writeTest(env, files, day, said, { refresh: { id: waiting, missed: Number(open.missed ?? 0) + 1 } }).catch(fail);
  else said.push(`test ${waiting} is half done: it stays`);

  // write it all
  files.delete(E.BOARD_DATA);
  before.delete(E.BOARD_DATA);
  const refused: string[] = [];
  const changed = await saveFiles(env, before, files, said, refused);
  if (testUpdate) await putDoc(env, 'board', 'test', testUpdate, 'update');
  if (sent) await putDoc(env, 'board', 'test', sent as never);
  if (kit) await putDoc(env, 'board', 'cardkit', kit as never);
  files.set(E.BOARD_DATA, JSON.stringify(boardData));
  const kept = ((boardData as { answers?: { day: string }[] }).answers ?? []).filter((x) => E.cmp(x.day, E.plus(day, -7)) > 0);
  await putDoc(env, 'board', 'data', { ...E.boardPayload(files, day), ...(answers.length || kept.length ? { answers: [...answers, ...kept].slice(0, 12) } : {}) } as never, 'update');
  // the marks count as read only once the merge is written: else the same ones come again tomorrow
  const merged = cursorMayAdvance(refused);
  if (brain && merged) await env.CBP.batch([setMeta(env, 'brain_seq', String(marks!.seq)), setMeta(env, 'brain_at', String(now))]);
  else if (brain) said.push('! Chinese Brain marks not saved: they are read again tomorrow');
  // Mondays every K and L is checked, not only the recent ones: a safety net, so the extension always mirrors Plus
  if (brain && !refused.includes(E.KW)) await writeBack(env, brain, files, day, now, said, false, new Date(day + 'T00:00:00Z').getUTCDay() === 1).catch((e) => said.push(`! Chinese Brain not written back: ${(e as Error).message}`));
  if (brain && merged && !refused.includes(E.LN)) {
    const drop = await freshBack(env, brain, files, now, said).catch((e) => (said.push(`! 新 not sent to Chinese Brain: ${(e as Error).message}`), [] as string[]));
    if (drop.length) said.push(...(await dropQueued(env, files, drop, day)));
  }
  said.push(`${changed} file(s) written`);
  if (!o.testOnly) await snapshot(env, day).catch((e) => said.push(`! snapshot: ${(e as Error).message}`));
  const report = JSON.stringify({ day, at: Date.now(), said });
  await env.CBP.batch([...(o.testOnly ? [] : [setMeta(env, 'nightly', report)]), ...(o.noTest ? [] : [setMeta(env, 'job.test', report)])]);
  return said;
}

/** Everything in CBP's database (files, documents, the review collection) as one JSON file in R2, kept 60 days. */
async function snapshot(env: Env, day: string) {
  const all = async (sql: string) => (await env.CBP.prepare(sql).all<Record<string, unknown>>()).results;
  const body = JSON.stringify({ day, files: await all('SELECT name, text FROM files'), docs: await all('SELECT col, id, data FROM docs'), anki: await all('SELECT * FROM anki').catch(() => []) });
  await env.FILES.put(`snap/${day}.json`, body, { httpMetadata: { contentType: 'application/json' } });
  const old = (await env.FILES.list({ prefix: 'snap/' })).objects.filter((o) => o.key < `snap/${E.plus(day, -60)}`).map((o) => o.key);
  if (old.length) await env.FILES.delete(old);
}

