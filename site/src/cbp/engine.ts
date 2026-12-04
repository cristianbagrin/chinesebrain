// Chinese Brain Plus: Chris's Chinese engine, ported line for line from life/chinese/words.py.
// It works on the same texts the Python reads (known-words.txt, learn-next.md, test-log.tsv, the sprint
// files, the Chinese Brain exports, data/*.tsv), kept in the CBP database's `files` table, so both give the
// same answer from the same data (tests/cbp-engine.test.ts and scripts/cbp-parity.ts check that).
// Pure: no I/O. A Files object goes in; what changed comes back in it.
import { TAIWAN_WORDS } from './taiwan-words.ts';

export type Files = Map<string, string>;

export const TOCFL_DATE = '2026-12-12';
export const LOGGED_FROM = '2026-10-28';
/** A test every day (his call, 2026-11-25): about ten minutes, never two at once; 3+ missed days → a short comeback. */
export const TEST_ITEMS = 10;
export const COMEBACK_AFTER = 3;
/** A word is known (K) once he has used it correctly in this many different situations (a test day, an essay, a tutor chat). */
export const SITUATIONS = 3;
export const LANES: Record<string, string> = { Life: 'life', Taiwan: 'tw', Test: 'test' };
const LANE_NAMES = Object.keys(LANES);
const NEXT_PATTERN = ['Life', 'Taiwan', 'Life', 'Test', 'Life', 'Taiwan', 'Life', 'Test', 'Life', 'Taiwan', 'Life', 'Test'];
const ADJ = /^[+-]\d+(\.\d+)?$/;
/** drill: an item of a leak's drill (`drills`); it logs against the leak, but the drill, not the retest schedule, reads it. */
export const TEST_KINDS = ['new', 'old', 'leak', 'burst', 'drill'];
export const WRITING_KINDS = ['free', 'essay'];
/** Daily-test items beyond the retest kinds: a listening drill (an exchange, answered in Chinese) and a TOCFL Band B
 *  question (single choice, four options). Neither moves the retest schedule. */
export const EXTRA_KINDS = ['listen', 'tocfl'];
/** lesson: the teaching step that opens a leak's drill (shown, never answered or logged). order: Order it, a sentence
 *  he puts back in order from shuffled tiles (plus.play), graded on the board by code; logged, never moves a schedule. */
export const ITEM_KINDS = [...TEST_KINDS, ...EXTRA_KINDS, 'lesson', 'order'];
export const RESULTS = ['pass', 'partial', 'fail', 'none'];
const SOURCE_WEIGHT: Record<string, number> = {
  Chris: 4, test: 3, essay: 3, free: 3, '動齡': 3,
  Todoist: 2, notes: 2, saved: 2, video: 2,
  Brain: 1, reader: 1, sweep: 1, TOCFL: 0,
};
/** Sources Chris dropped: the tag goes from every queued word the next time the queue is saved (Lexirise, Dec 4 2026). */
const RETIRED_SOURCES = new Set(['Lexirise']);

export const KW = 'known-words.txt';
export const LN = 'learn-next.md';
export const LOG = 'test-log.tsv';
export const FREQ = 'data/zh-freq.tsv';
export const TOC = 'data/tocfl.tsv';
export const ANKI = 'anki/latest.txt';
export const BOARD_DATA = 'board/data.json';

// ---------- Python's ways, where JavaScript differs ----------
export const key = (w: string) => w.trim().replaceAll('臺', '台');
export function plus(d: string, n: number) {
  const t = new Date(d + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
/** Python's str < str: by code point (JavaScript's < compares UTF-16 units). */
export function cmp(a: string, b: string) {
  const x = [...a], y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = x[i].codePointAt(0)! - y[i].codePointAt(0)!;
    if (d) return d;
  }
  return x.length - y.length;
}
/** Python's round(x, n): the exact binary value, ties to even. */
export function pyRound(x: number, n: number) {
  const [int, frac = ''] = exactDecimal(Math.abs(x)).split('.');
  const kept = BigInt(int + frac.slice(0, n).padEnd(n, '0'));
  const tail = frac.slice(n).replace(/0+$/, '');
  // the exact value against the halfway point: above rounds up, below down, exactly on it to even
  const up = tail === '' ? false : tail[0] > '5' || (tail[0] === '5' && (tail.length > 1 || kept % 2n === 1n));
  const v = Number(up ? kept + 1n : kept) / 10 ** n;
  return x < 0 ? -v : v;
}
function exactDecimal(x: number) {
  // x = mantissa * 2^e exactly; write it in base 10 with BigInt
  const buf = new DataView(new ArrayBuffer(8));
  buf.setFloat64(0, x);
  const hi = buf.getUint32(0), lo = buf.getUint32(4);
  const expBits = (hi >>> 20) & 0x7ff;
  let mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  let e: number;
  if (expBits === 0) e = -1074;
  else { mant |= 1n << 52n; e = expBits - 1075; }
  if (e >= 0) return (mant << BigInt(e)).toString();
  const scaled = mant * 5n ** BigInt(-e); // mant * 2^e = mant * 5^-e / 10^-e
  const digits = scaled.toString().padStart(-e + 1, '0');
  return digits.slice(0, digits.length + e) + '.' + digits.slice(digits.length + e);
}
/** Python's str(float): 3.0, 4.5, 7.1. */
export const pyFloat = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const lines = (t: string) => t.split('\n');

// ---------- known-words.txt ----------
export function loadKw(files: Files) {
  const l = lines(files.get(KW) ?? '');
  if (l.length && l[l.length - 1] === '') l.pop();
  return l;
}
export function kwIndex(l: string[]) {
  const idx = new Map<string, number>();
  l.forEach((x, i) => {
    if (!x.trim() || x.startsWith('#')) return;
    idx.set(key(x.split('\t')[0]), i);
  });
  return idx;
}
export function kwGet(l: string[], i: number): [string, string, string] {
  const p = [...l[i].split('\t'), '', ''];
  return [p[0], p[1], p[2]];
}
export const kwTotal = (l: string[]) => l.filter((x) => x.trim() && !x.startsWith('#')).length;
/** When Plus itself last changed each word's status (ms), kept 60 days: the newer change wins against his
 *  Chinese Brain marks, to the minute, not by whole days (merge, and writeBack in nightly.ts). */
export const KW_TIMES = 'known-words-times.json';
export const kwTimes = (files: Files): Record<string, number> => {
  try {
    return JSON.parse(files.get(KW_TIMES) ?? '{}');
  } catch {
    return {};
  }
};
/** known-words.txt saved; every word whose status Plus changed is stamped `at` (null: a change brought in from
 *  Chinese Brain, which carries its own time). */
export function kwSave(files: Files, l: string[], at: number | null = Date.now()) {
  const old = files.has(KW) ? kwStatus(loadKw(files)) : new Map<string, [string, string]>();
  files.set(KW, l.join('\n') + '\n');
  if (at === null) return;
  const now = kwStatus(l), times = kwTimes(files);
  let changed = false;
  for (const w of new Set([...old.keys(), ...now.keys()])) if (old.get(w)?.[0] !== now.get(w)?.[0]) (times[w] = at), (changed = true);
  for (const [w, t] of Object.entries(times)) if (t < at - 60 * 86_400_000) (delete times[w], (changed = true));
  if (changed) files.set(KW_TIMES, JSON.stringify(times));
}
export function kwStatus(l: string[]) {
  const out = new Map<string, [string, string]>();
  for (const i of kwIndex(l).values()) {
    const [w, s, d] = kwGet(l, i);
    out.set(key(w), [s, d]);
  }
  return out;
}

// ---------- data: frequency and the TOCFL list ----------
const freqMemo = new WeakMap<object, { f: Map<string, number>; t2s: Map<string, string> }>();
const tocMemo = new WeakMap<object, Map<string, string>>();
function freqData(files: Files) {
  let m = freqMemo.get(files);
  if (!m) {
    const f = new Map<string, number>(), t2s = new Map<string, string>();
    for (const l of lines(files.get(FREQ) ?? '')) {
      if (l.startsWith('#') || !l) continue;
      const [a, b] = l.split('\t');
      if (a.startsWith('~')) t2s.set(a.slice(1), b);
      else f.set(a, parseFloat(b));
    }
    m = { f, t2s };
    freqMemo.set(files, m);
  }
  return m;
}
const simp = (files: Files, w: string) => {
  const { t2s } = freqData(files);
  return [...key(w)].map((c) => t2s.get(c) ?? c).join('');
};
export function zipf(files: Files, word: string): number | null {
  const { f } = freqData(files);
  if (!f.size) return null;
  const s = [...simp(files, word)];
  const whole = s.join('');
  if (f.has(whole)) return f.get(whole)!;
  let inv = 0, i = 0, n = 0;
  while (i < s.length) {
    let found = false;
    for (let j = Math.min(s.length, i + 6); j > i; j--) {
      const piece = s.slice(i, j).join('');
      if (f.has(piece)) {
        inv += 1 / 10 ** (f.get(piece)! - 9);
        n += 1;
        i = j;
        found = true;
        break;
      }
    }
    if (!found) return null;
  }
  return pyRound(Math.log10(1 / inv / 10 ** (n - 1)) + 9, 2);
}
export const listed = (files: Files, word: string) => freqData(files).f.has(simp(files, word));
export function tocfl(files: Files) {
  let m = tocMemo.get(files);
  if (!m) {
    m = new Map();
    for (const l of lines(files.get(TOC) ?? '')) {
      if (!l.startsWith('#') && l.trim()) {
        const p = l.split('\t');
        m.set(p[0], p[1]);
      }
    }
    tocMemo.set(files, m);
  }
  return m;
}

// ---------- test-log.tsv ----------
export type Row = { i: number; date: string; target: string; kind: string; result: string; note: string };
export function readLog(files: Files): Row[] {
  const rows: Row[] = [];
  lines(files.get(LOG) ?? '').forEach((l, i) => {
    if (i === 0 || !l.trim()) return;
    const p = [...l.split('\t'), '', '', '', '', ''];
    rows.push({ i, date: p[0].trim(), target: p[1].trim(), kind: p[2].trim(), result: p[3].trim(), note: p[4].trim() });
  });
  return rows;
}
export function appendLog(files: Files, rows: Partial<Row>[]) {
  let text = files.get(LOG) ?? '';
  if (text && !text.endsWith('\n')) text += '\n';
  text += rows.map((r) => [r.date, r.target, r.kind, r.result || '-', (r.note ?? '').replaceAll('\t', ' ').replaceAll('\n', ' ')].join('\t') + '\n').join('');
  files.set(LOG, text);
}

export class Item {
  active = false; due: string | null = null; streak = 0; fails = 0;
  tries: string[] = []; lastTest: string | null = null; burst = false; retired: string | null = null; form = '';
  /** Opened by a listening drill or a TOCFL item he failed: a recognition problem, retested as a reading item. */
  read = false;
  name: string;
  constructor(name: string) {
    this.name = name;
  }
  activate(d: string, res: string, tested: boolean) {
    this.active = true; this.retired = null; this.due = plus(d, 3); this.streak = 0;
    this.fails = res === 'fail' && tested ? 1 : 0;
    this.tries = tested ? [res[0]] : [];
    this.burst = false; this.read = false;
  }
}
/** A target that is a word (a listening or TOCFL item's target can be "TOCFL reading", "listening"). */
const isWord = (t: string) => /[㐀-鿿]/.test(t);
const sortRows = (a: Row, b: Row) => cmp(a.date, b.date) || a.i - b.i;
export function schedule(rows: Row[]) {
  const items = new Map<string, Item>();
  const it = (name: string) => {
    if (!items.has(name)) items.set(name, new Item(name));
    return items.get(name)!;
  };
  const seeds = rows.filter((r) => r.kind === 'seed').map((r) => r.i);
  const live = rows.filter((r) => !seeds.length || r.i >= seeds[0]);
  for (const r of rows) if (r.kind === 'form') it(r.target).form = r.note;
  const events: Row[] = live.filter((r) => r.kind === 'seed');
  const bursts = new Map<string, Row>();
  for (const r of live.filter((r) => r.kind !== 'seed' && r.kind !== 'drill').sort(sortRows)) {
    if (r.kind === 'burst') {
      const k = r.target + '\u0000' + r.date;
      if (!bursts.has(k)) {
        bursts.set(k, { ...r });
        events.push(bursts.get(k)!);
      } else if (r.result !== 'pass') {
        const b = bursts.get(k)!;
        b.result = [b.result, r.result].includes('fail') ? 'fail' : 'partial';
      }
    } else events.push(r);
  }
  for (const e of events) {
    const k = e.kind, d = e.date, res = e.result, x = it(e.target);
    if (k === 'seed') {
      const v: Record<string, string> = {};
      for (const m of e.note.matchAll(/(\w+)=(\S*)/g)) v[m[1]] = m[2];
      x.active = true; x.due = v.due ?? null; x.streak = parseInt(v.streak ?? '0'); x.fails = parseInt(v.fails ?? '0');
      x.tries = [...(v.tries ?? '')]; x.lastTest = v.last || null;
      x.burst = x.fails >= 3;
    } else if (k === 'retire') {
      x.active = false; x.retired = d; x.burst = false;
    } else if (TEST_KINDS.includes(k) && ['pass', 'partial', 'fail'].includes(res)) {
      x.lastTest = maxStr(x.lastTest ?? d, d);
      if (!x.active) {
        if (res !== 'pass') x.activate(d, res, true);
        continue;
      }
      if (res === 'pass') {
        if (k !== 'burst' && cmp(d, x.due!) < 0) {
          x.fails = 0;
          continue;
        }
        x.tries.push('s');
        x.fails = 0; x.burst = false;
        if (x.streak >= 1) { x.active = false; x.retired = d; }
        else { x.streak = 1; x.due = plus(d, 7); }
      } else {
        x.tries.push(res[0]);
        x.due = plus(d, 3); x.streak = 0;
        x.fails = res === 'fail' ? x.fails + 1 : 0;
        x.burst = x.fails >= 3;
      }
    } else if ((WRITING_KINDS.includes(k) && ['partial', 'fail'].includes(res)) || (EXTRA_KINDS.includes(k) && res === 'fail' && isWord(e.target))) {
      if (x.lastTest && cmp(d, x.lastTest) < 0) continue;
      if (x.active) { x.due = minStr(x.due!, plus(d, 3)); x.streak = 0; }
      else x.activate(d, res, false);
      if (EXTRA_KINDS.includes(k)) x.read = true;
    }
  }
  return items;
}
const maxStr = (a: string, b: string) => (cmp(a, b) >= 0 ? a : b);
const minStr = (a: string, b: string) => (cmp(a, b) <= 0 ? a : b);
export function table(rows: Row[]) {
  return [...schedule(rows).values()].filter((x) => x.active)
    .sort((a, b) => cmp(a.due!, b.due!) || b.fails - a.fails || cmp(a.name, b.name));
}
const lastSent = (rows: Row[]) => {
  const s = rows.filter((r) => r.kind === 'sent').map((r) => r.i);
  return s.length ? s[s.length - 1] : -1;
};
export function waitingTest(rows: Row[]) {
  const sent = rows.filter((r) => r.kind === 'sent').map((r) => r.target);
  const last = sent[sent.length - 1];
  return last !== undefined && !rows.some((r) => r.kind === 'graded' && r.target === last) ? last : null;
}
export function cardsSinceTest(rows: Row[]) {
  const after = lastSent(rows);
  return [...new Set(rows.filter((r) => r.kind === 'card' && r.i > after).map((r) => r.target))];
}

// ---------- learn-next.md: the queue ----------
export type Entry = { word: string; pinyin: string; gloss: string; sources: string[]; raw?: number; score?: number };
type Section = [string, string, Entry[] | string[]];
export class Queue {
  head = '';
  sections: Section[] = [];
  nextUp: [string, string, string, string, string?][] = []; // word, pinyin, gloss, lane, the sprint's tag (R, S, H)
  changed = false;
  constructor(text: string) {
    const t = lines(text);
    const heads = t.map((l, i) => (l.startsWith('## ') ? i : -1)).filter((i) => i >= 0);
    this.head = heads.length ? t.slice(0, heads[0]).join('\n').replace(/\s+$/, '') : '';
    heads.forEach((h, n) => {
      const end = n + 1 < heads.length ? heads[n + 1] : t.length;
      const title = t[h].slice(3);
      const name = title.split(' (')[0].split(' —')[0].trim();
      const rest = title.includes(' — ') ? title.slice(title.indexOf(' — ') + 3) : '';
      const body = t.slice(h + 1, end);
      if (LANE_NAMES.includes(name)) {
        const entries: Entry[] = [];
        for (const l of body) {
          if (!l.startsWith('- ')) continue;
          const f = l.slice(2).split(' · ');
          const sources = f.length > 3 ? f[f.length - 1].split(',').map((s) => s.trim()).filter(Boolean) : [];
          const kept = sources.filter((s) => !RETIRED_SOURCES.has(s));
          if (kept.length !== sources.length) this.changed = true;
          entries.push({
            word: f[0].trim(),
            pinyin: f.length > 1 ? f[1] : '',
            gloss: f.length > 4 ? f.slice(2, -2).join(' · ') : f.length > 2 ? f[2] : '',
            sources: kept,
          });
        }
        this.sections.push([name, rest, entries]);
      } else if (name !== 'Next up') {
        this.sections.push([name, rest, body.filter((l) => l.trim())]);
      }
    });
  }
  lane(name: string): Entry[] {
    const s = this.sections.find((s) => s[0] === name);
    return (s?.[2] ?? []) as Entry[];
  }
  *entries(): Generator<[string, Entry]> {
    for (const name of LANE_NAMES) for (const e of this.lane(name)) yield [name, e];
  }
  find(word: string): [string | null, Entry | null] {
    const k = key(word);
    for (const [name, e] of this.entries()) if (key(e.word) === k) return [name, e];
    return [null, null];
  }
  parked(word: string) {
    const k = key(word);
    return (this.lane('Parked') as unknown as string[]).some((l) => l.split(' · ').map(key).includes(k));
  }
  remove(word: string) {
    const k = key(word);
    let where: string | null = null;
    for (const s of this.sections) {
      if (LANE_NAMES.includes(s[0])) {
        const n = s[2].length;
        s[2] = (s[2] as Entry[]).filter((e) => key(e.word) !== k);
        if (s[2].length < n) where = s[0];
      } else if (s[0] === 'Parked') {
        s[2] = (s[2] as string[]).map((l) => l.split(' · ').filter((x) => key(x) !== k).join(' · '));
      }
    }
    this.changed = this.changed || !!where;
    return where;
  }
  add(lane: string, word: string, pinyin: string, gloss: string, sources: string[]) {
    const [name, e] = this.find(word);
    if (e) {
      e.sources.push(...sources);
      this.changed = true;
      return `${word}: already in ${name}, +${sources.join(', ')}`;
    }
    this.lane(lane).push({ word: key(word), pinyin, gloss, sources: [...sources] });
    this.changed = true;
    return `${word} → ${lane}`;
  }
  text() {
    const out = [this.head, '', '## Next up', ''];
    this.nextUp.forEach(([w, p, g, lane], n) => out.push(`${n + 1}. ${w} · ${p} · ${g} (${lane})`));
    for (const [name, rest, body] of this.sections) {
      if (LANE_NAMES.includes(name)) {
        out.push('', `## ${name} (${body.length})` + (rest ? ` — ${rest}` : ''), '');
        for (const e of body as Entry[]) out.push(`- ${e.word} · ${e.pinyin} · ${e.gloss} · ${pyFloat(e.score!)} · ${e.sources.join(', ')}`);
      } else {
        const n = name === 'Parked' ? (body as string[]).reduce((a, l) => a + l.split(' · ').filter((x) => x.trim()).length, 0) : null;
        out.push('', `## ${name}` + (n !== null ? ` (${n})` : '') + (rest ? ` — ${rest}` : ''), '');
        out.push(...(body as string[]));
      }
    }
    return out.join('\n').replace(/\n+$/, '') + '\n';
  }
  save(files: Files, today: string) {
    rank(files, this, today);
    files.set(LN, this.text());
  }
}
export const loadQueue = (files: Files) => new Queue(files.get(LN) ?? '');

// ---------- sprints ----------
export const sprintNames = (files: Files) => [...files.keys()].filter((n) => /^[^/]*-sprint\.md$/.test(n)).sort(cmp);
export function sprintFile(files: Files, today: string) {
  // a focus he started himself on the board (keeper.ts, `[focus]` on line 1) goes ahead of the planned sprints while
  // it runs; among the rest, the one ending first wins
  const live: [string, string][] = [];
  for (const p of sprintNames(files)) {
    const first = lines(files.get(p)!)[0] + '\n';
    const m = first.match(/\[until (\d{4}-\d{2}-\d{2})\]/);
    const f = first.match(/\[from (\d{4}-\d{2}-\d{2})\]/);
    if (m && cmp(today, m[1]) <= 0 && (!f || cmp(f[1], today) <= 0)) live.push([(first.includes('[focus]') ? '0' : '1') + m[1], p]);
  }
  live.sort((a, b) => cmp(a[0], b[0]) || cmp(a[1], b[1]));
  return live.length ? live[0][1] : null;
}
export function sprintRule(files: Files, path: string, name: string) {
  const l = lines(files.get(path)!).find((x) => x.startsWith(`- **${name}**`));
  return l ? l.replace(/^[- ]+/, '').trim() : '';
}
export function sprintCap(files: Files, path: string) {
  const m = files.get(path)!.match(/Retest cap: (\d+)/);
  return m ? parseInt(m[1]) : 1;
}
/** Room a test keeps for the rest (L words still short of three situations, TOCFL, listening) when retests lead. */
export const RETEST_ROOM = 3;
/** How many retests a test takes: the sprint's "Retest cap: N" while one is on; else every overdue one leads, up to
 *  all but RETEST_ROOM items (the monthly pass's proposal, his yes on 2026-12-04: three or five a day never caught up
 *  with the pile, 42 by December). The board and the nightly alike. */
export function retestCap(files: Files, today: string) {
  const sp = sprintFile(files, today);
  if (sp) return sprintCap(files, sp);
  return Math.min(table(readLog(files)).filter((x) => cmp(x.due!, today) <= 0).length, TEST_ITEMS - RETEST_ROOM);
}
/** The sprint's R words (read only: tested as a written line, never said), while a sprint is on. */
export function sprintReadOnly(files: Files, today: string) {
  const sp = sprintFile(files, today), out = new Set<string>();
  if (sp) for (const l of lines(files.get(sp)!)) {
    const m = l.match(/^\d+\.\s+(.+?) · .+? · .+? · R\b/u);
    if (m) out.add(key(m[1]));
  }
  return out;
}
export function sprintWords(files: Files, path: string): [number, string, string, string, boolean, string][] {
  const out: [number, string, string, string, boolean, string][] = [];
  lines(files.get(path)!).forEach((l, i) => {
    const m = l.match(/^\d+\.\s+(.+?) · (.+?) · (.+?) · ([A-Z])\b(.*)$/u);
    if (m) out.push([i, m[1].trim(), m[2].trim(), m[3].trim(), m[5].includes('✓'), m[4]]);
  });
  return out;
}

// ---------- ranking ----------
export function rank(files: Files, q: Queue, today: string) {
  const status = kwStatus(loadKw(files));
  const readable = new Set<string>();
  for (const [w, [s]] of status) if (s === 'K') for (const c of w) readable.add(c);
  const toc = tocfl(files);
  const wanted = [...q.entries()].map(([, e]) => key(e.word));
  for (const [w, lv] of toc) if (['N1', 'N2', '1', '2', '3', '4'].includes(lv) && !status.has(w)) wanted.push(w);
  const charCount = new Map<string, number>();
  for (const w of new Set(wanted)) for (const c of new Set(w)) if (!readable.has(c)) charCount.set(c, (charCount.get(c) ?? 0) + 1);
  const beforeTest = cmp(today, TOCFL_DATE) <= 0;
  for (const [, e] of q.entries()) {
    const w = key(e.word);
    const adj = e.sources.filter((s) => ADJ.test(s)).reduce((a, s) => a + parseFloat(s), 0);
    let weights = e.sources.filter((s) => !ADJ.test(s)).map((s) => SOURCE_WEIGHT[s.split(/\s+/)[0]] ?? 1);
    if (!weights.length) weights = [1];
    const personal = 1.5 * Math.min(5, Math.max(...weights) + 0.5 * (weights.length - 1));
    const L = status.get(w)?.[0] === 'L' ? 4 : 0;
    const z = zipf(files, w);
    let freq = z !== null ? Math.min(3.5, Math.max(0, z - 2.5)) : 0;
    if ([...w].length > 1 && !listed(files, w)) freq = Math.max(freq, 1);
    const lv = toc.get(w);
    const tb = (({ N1: 1.5, N2: 1.5, '1': 1.5, '2': 1.5, '3': 1.5, '4': 1 } as Record<string, number>)[lv ?? ''] ?? 0) * (beforeTest ? 1 : 0.5);
    const fresh = new Set([...w].filter((c) => !readable.has(c)));
    let reading = 0;
    for (const c of fresh) reading += Math.min(1, ((charCount.get(c) ?? 1) - 1) / 6);
    reading = Math.min(2, reading);
    e.raw = pyRound(1 + personal + L + freq + tb + reading + adj, 1);
    e.score = e.raw;
  }
  for (const s of q.sections) if (LANE_NAMES.includes(s[0])) (s[2] as Entry[]).sort((a, b) => b.raw! - a.raw! || cmp(a.word, b.word));
  const sp = sprintFile(files, today);
  if (sp) {
    q.nextUp = sprintWords(files, sp).filter(([, w, , , done]) => !done && status.get(key(w))?.[0] !== 'K').slice(0, 12).map(([, w, p, g, , tag]) => [w, p, g, 'Life', tag]);
  } else {
    const tops = Object.fromEntries(LANE_NAMES.map((n) => [n, q.lane(n)[Symbol.iterator]()]));
    q.nextUp = [];
    for (const lane of NEXT_PATTERN) {
      const e = tops[lane].next();
      if (!e.done) q.nextUp.push([e.value.word, e.value.pinyin, e.value.gloss, lane]);
    }
  }
}

// ---------- Chinese Brain exports and the Anki snapshot ----------
export type BrainRow = { word: string; now: string; was: string; date: string; pinyin: string; meaning: string; sentence: string; source: string; saved: string; at: number };
export function readExport(text: string): [BrainRow[], string, boolean] {
  const rows: BrainRow[] = [];
  let edate: string | null = null, full = false;
  for (let l of lines(text)) {
    l = l.replace(/\r$/, '');
    if (l.startsWith('#')) {
      const m = l.match(/(\d{4}-\d{2}-\d{2})/);
      if (m && edate === null) edate = m[1];
      if (l.includes('everything so far')) full = true;
      continue;
    }
    if (!l.trim() || l.startsWith('word\t')) continue;
    const p = [...l.split('\t'), ...Array(10).fill('')];
    rows.push({ word: p[0].trim(), now: p[1].trim() || '-', was: p[2].trim() || '-', date: p[3].trim(), pinyin: p[4], meaning: p[5], sentence: p[6], source: p[7], saved: p[8], at: Number(p[9]) || 0 });
  }
  return [rows, edate ?? '0000-00-00', full];
}
export const exportNames = (files: Files) => [...files.keys()].filter((n) => /^imported\/chinese-brain-.*\.tsv$/.test(n)).sort(cmp);
export function ankiTargets(files: Files) {
  const t = new Set<string>();
  for (const l of lines(files.get(ANKI) ?? '')) {
    if (l.startsWith('#')) continue;
    const p = l.split('\t');
    if (p.length > 1 && p[1].trim()) t.add(key(p[1]));
  }
  return t;
}
export function savedSentences(files: Files, word: string) {
  const k = key(word), out: string[] = [];
  for (const f of exportNames(files)) {
    for (const r of readExport(files.get(f)!)[0]) {
      if (key(r.word) === k && r.saved.trim()) out.push(...r.saved.split('‖').map((x) => x.trim()).filter(Boolean));
    }
  }
  return [...new Set(out)];
}

// ---------- what the commands print ----------
export function statusText(files: Files, today: string) {
  const t = table(readLog(files));
  const out = [`Retest table, ${t.length} items (due · item · tries · right form)`];
  for (const x of t) {
    const flag = cmp(x.due!, today) < 0 ? ' · OVERDUE' : x.due === today ? ' · due' : '';
    out.push(`  ${x.due} · ${x.name} · ${x.tries.slice(-4).join('') || '-'}${x.burst ? ' · BURST' : ''}${flag} · ${x.form || '?'}`);
  }
  return out.join('\n') + '\n';
}

export function testPlanText(files: Files, today: string, allItems = false) {
  const out: string[] = [];
  const rows = readLog(files);
  const w = waitingTest(rows);
  if (w && !allItems) {
    return `Test ${w} is still on the board, not filed. Pull board/test and run \`words.py ingest\` first; one test at a time.\n`;
  }
  const t = table(rows);
  const sp = sprintFile(files, today);
  const cap = allItems ? null : retestCap(files, today);
  const due = t.filter((x) => cmp(x.due!, today) <= 0);
  const burst = due.filter((x) => x.burst);
  if (burst.length && !allItems) {
    const x = burst[0];
    return `BURST: ${x.name} failed three tests in a row. The whole test is a burst drill on it: 8–10 fast situations, every one needing the right form (${x.form}).\n`;
  }
  out.push(due.length ? 'Retests due (oldest first):' : 'No retests due.');
  for (const x of cap === null ? due : due.slice(0, cap)) out.push(`  ${x.name} · due ${x.due} · tries ${x.tries.slice(-4).join('') || '-'} · right form: ${x.form || '?'}`);
  if (cap !== null && due.length > cap) out.push(`  (${due.length - cap} more due; they wait for the next test)`);
  const taught = new Set([...ankiTargets(files), ...rows.filter((r) => r.kind === 'card').map((r) => key(r.target))]);
  const names = new Set(t.map((x) => x.name));
  const st = kwStatus(loadKw(files));
  const waiting = [...st].filter(([w, [s, d]]) => s === 'L' && taught.has(w) && cmp(d, plus(today, -14)) <= 0 && !names.has(w))
    .map(([w, [, d]]) => [d, w] as [string, string]).sort((a, b) => cmp(a[0], b[0]) || cmp(a[1], b[1]));
  const n = allItems ? 2 : 1;
  if (waiting.length) {
    out.push(`Delayed check (${waiting.length} L words taught 2+ weeks ago; oldest first):`);
    for (const [d, w] of waiting.slice(0, n)) out.push(`  ${w} · taught or last changed ${d}`);
  }
  const since = cardsSinceTest(rows).filter((w) => st.get(key(w))?.[0] !== 'K');
  out.push('Cards since the last test: ' + (since.length ? since.join(' · ') : 'none'));
  if (sp) out.push(`Sprint on (${sp}): ${sprintRule(files, sp, 'Tests') || 'see its file'}`);
  return out.join('\n') + '\n';
}

// ---------- a leak he keeps failing: taught, then drilled on spaced days (switch plus.drill) ----------
// The state is read from the log like the retest table, never kept by hand:
//   off → lesson (the next test opens with a teaching step and a run of drill items) → drill (fewer items on spaced
//   days) → off once it held in enough different situations, one of them his own free production; then it is back in
//   the normal retests. Two failing days in a row after the lesson teach it again, with the newest misses.
/** Fails from this day on can open a drill (Chris's call, Nov 28: Duration after the verb, missed on Nov 26 after 13
 *  results, is why). */
export const DRILL_FROM = '2026-11-26';
export const DRILL = {
  /** a fail opens it when he has at least minResults results before it and passed fewer than passBelow of them, or
   *  when the result before it was a miss too (a partial counts as a miss) */
  minResults: 5, passBelow: 0.8,
  /** days from one session to the next: the day after the lesson, then 2 more, then 4 (lesson day +1, +3, +7), then
   *  every 4; a failing day starts them over */
  gaps: [1, 2, 4],
  /** drill items: in the lesson's test; in the first session after it (or after a fail); later */
  lessonItems: 5, firstItems: 3, laterItems: 2,
  /** at most this many of a test's items go to lessons and drills, so retests keep their place */
  maxSlots: 7,
  /** it leaves after holding on this many different days after the lesson (since its last fail): at least one a drill
   *  session, at least one free production (an essay, or a drill's open answer) */
  held: 3,
  /** failing days in a row after the lesson that teach it again */
  relearn: 2,
};
export type Drill = {
  name: string; phase: 'lesson' | 'drill'; since: string; lessonDay: string | null;
  /** the day the next session is due, and how many drill items it gets */
  due: string; items: number;
  held: number; free: boolean; drilled: boolean;
};
const GRADED = ['pass', 'partial', 'fail'];
/** A tracked item that is a pattern, not a word: named in English, or retested as a leak. */
export function isLeak(rows: Row[], name: string) {
  return /[A-Za-z]{2,}/.test(name) || !isWord(name) || rows.some((r) => r.target === name && ['leak', 'burst', 'drill'].includes(r.kind));
}
/** The fail that opens a drill, given every result before it. */
export function drillTrigger(before: Row[]) {
  const prev = before[before.length - 1];
  if (prev && prev.result !== 'pass') return true;
  const p = before.filter((r) => r.result === 'pass').length;
  return before.length >= DRILL.minResults && p / before.length < DRILL.passBelow;
}
const isFree = (r: Row) => r.result === 'pass' && (WRITING_KINDS.includes(r.kind) || (r.kind === 'drill' && /^open:/.test(r.note)));
/** One leak's drill, replayed from its results (test items, drill items, essays), oldest first; null when it has none. */
export function drillOf(name: string, results: Row[]): Drill | null {
  const rs = results.filter((r) => r.target === name && GRADED.includes(r.result) && (TEST_KINDS.includes(r.kind) || WRITING_KINDS.includes(r.kind))).sort(sortRows);
  const before: Row[] = [];
  const open = (since: string): Drill => ({ name, phase: 'lesson', since, lessonDay: null, due: since, items: DRILL.lessonItems, held: 0, free: false, drilled: false });
  let d: Drill | null = null, last = '', reset = '', sessions = 0, failDays = 0;
  for (const day of [...new Set(rs.map((r) => r.date))]) {
    const that = rs.filter((r) => r.date === day), drill = that.some((r) => r.kind === 'drill');
    if (!d) {
      for (const r of that) {
        if (!d && r.result === 'fail' && r.kind !== 'drill' && cmp(day, DRILL_FROM) >= 0 && drillTrigger(before)) d = open(day);
        before.push(r);
      }
      continue;
    }
    before.push(...that);
    if (d.phase === 'lesson') {
      // the lesson's test: taught and drilled the same day; what counts starts the day after
      if (drill) {
        Object.assign(d, { phase: 'drill', lessonDay: day });
        last = reset = day;
        sessions = failDays = 0;
      }
      continue;
    }
    if (drill) last = day;
    if (that.some((r) => r.result === 'fail')) {
      reset = day; sessions = 0;
      Object.assign(d, { held: 0, free: false, drilled: false });
      if (++failDays >= DRILL.relearn) (d = open(day)), (failDays = 0);
      continue;
    }
    if (drill) sessions++;
    if (that.some((r) => r.result === 'pass')) {
      failDays = 0; d.held++;
      if (that.some(isFree)) d.free = true;
      if (drill) d.drilled = true;
    }
    if (d.held >= DRILL.held && d.free && d.drilled) d = null;
  }
  if (d?.phase === 'drill') {
    d.due = plus(maxStr(last, reset), DRILL.gaps[Math.min(sessions, DRILL.gaps.length - 1)]);
    d.items = sessions ? DRILL.laterItems : DRILL.firstItems;
  }
  return d;
}
/** Every leak in a drill now, by name. */
export function drills(rows: Row[]) {
  const out = new Map<string, Drill>();
  for (const name of new Set(rows.filter((r) => GRADED.includes(r.result) && TEST_KINDS.includes(r.kind)).map((r) => r.target))) {
    if (!isLeak(rows, name)) continue;
    const d = drillOf(name, rows);
    if (d) out.set(name, d);
  }
  return out;
}
/** His own misses of a leak as [wrong, right], newest first, from the log's "his answer → the natural one" notes. */
export function leakPairs(rows: Row[], name: string, n = 6): [string, string][] {
  const out: [string, string][] = [];
  const zh = (s: string) => /[㐀-鿿]/.test(s);
  for (const r of rows.filter((r) => r.target === name && ['fail', 'partial'].includes(r.result)).sort(sortRows).reverse()) {
    const k = r.note.lastIndexOf(' → ');
    if (k < 0) continue;
    let a = r.note.slice(0, k).replace(/^DAY \d+\s*:?\s*/, '').replace(/^open:\s*/, '').replace(/^[A-Za-z][^:：]{0,40}[:：]\s*/, '');
    if (a.includes('(') && !a.slice(a.lastIndexOf('(')).includes(')')) a = a.slice(0, a.lastIndexOf('('));
    let b = r.note.slice(k + 3).replace(/\s*\([^)]*\)\s*$/, '');
    if (!b.includes('(')) b = b.replace(/\)\s*$/, '');
    const [w, f] = [a.trim(), b.trim()];
    if (!zh(w) || !zh(f) || w === f || out.some((p) => p[0] === w)) continue;
    out.push([w, f]);
    if (out.length >= n) break;
  }
  return out;
}
/** The line of chinese.md's Leaks that is this leak (the pattern, the fix, examples): the closest by shared words. */
export function leakRule(md: string, name: string) {
  const sec = mdSection(md, 'Leaks (attack these)');
  const stop = new Set(['the', 'and', 'for', 'not', 'takes', 'with']);
  const tok = (s: string) => [...(s.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !stop.has(w)), ...(s.match(/[㐀-鿿]/g) ?? [])];
  const want = new Set(tok(name));
  let best = '', score = 0;
  for (const l of sec.split('\n').map((x) => x.trim()).filter((x) => /^(\d+\.|-)\s/.test(x))) {
    const clean = l.replace(/^(\d+\.|-)\s+/, '').replaceAll('**', '');
    const have = new Set(tok(clean.slice(0, 90)));
    const s = [...want].filter((w) => have.has(w)).length / (want.size || 1);
    if (s > score) (score = s), (best = clean);
  }
  return score >= 0.6 ? best : '';
}
/** For the essay job: the leaks he is drilling now, so every use or miss of them gets its log row ('' when none). */
export function drillNote(files: Files, on: boolean) {
  const names = on ? [...drills(readLog(files)).keys()] : [];
  return names.length ? `\nBeing drilled now (log a row for every use or miss of these, a clean one too): ${names.join(' · ')}` : '';
}
/** A written test's lesson and drill items, set right by code where it can (instead of asking again): a lesson's pairs
 *  that aren't his own misses are replaced by his own, and the last drill item of each leak is the open one. */
export function drillRepair(files: Files, doc: TestDoc) {
  const rows = readLog(files), items = doc.items ?? [], said: string[] = [];
  const cjk = (s: unknown) => [...String(s ?? '')].filter((c) => /[㐀-鿿]/.test(c));
  for (const it of items.filter((x) => x.kind === 'lesson')) {
    const mine = leakPairs(rows, String(it.target));
    const ok = (p: unknown) => {
      if (!Array.isArray(p) || p.length !== 2 || !cjk(p[0]).length || !cjk(p[1]).length || p[0] === p[1]) return false;
      const c = cjk(p[0]);
      return mine.some(([w]) => { const have = new Set(cjk(w)); return c.filter((x) => have.has(x)).length / c.length >= 0.8; });
    };
    const pairs = (Array.isArray(it.pairs) ? it.pairs : []).filter(ok).slice(0, 4);
    if (pairs.length < 3 && mine.length) {
      said.push(`lesson ${it.target}: pairs replaced by his own misses`);
      it.pairs = mine.slice(0, 4);
    } else it.pairs = pairs;
  }
  for (const t of new Set(items.filter((x) => x.kind === 'drill').map((x) => String(x.target)))) {
    const ds = items.filter((x) => x.kind === 'drill' && String(x.target) === t);
    if (!ds.some((x) => x.open)) ds[ds.length - 1].open = true;
  }
  return said;
}

/** One item of the daily test, decided by code before the writer sees it. `mode` read: a written line he reads
 *  (`read`), never something he says (a sprint R word, a word he failed to recognize); say: a situation he answers;
 *  teach: a lesson step he reads before its drill items. */
export type Slot = { what: 'burst' | 'retest' | 'learning' | 'tocfl' | 'listen' | 'card' | 'holds' | 'lesson' | 'drill' | 'order'; kind: string; target: string; mode: 'say' | 'read' | 'choice' | 'hear' | 'teach' | 'order'; note: string; open?: boolean };

/** The lesson and drill slots a test opens with (drill: the plus.drill switch is on): the oldest leak waiting for its
 *  lesson, then drill sessions due by tomorrow (the test is taken the day after it's written), up to DRILL.maxSlots. */
export function drillSlots(files: Files, today: string): Slot[] {
  const rows = readLog(files), md = files.get(MEMORY) ?? '', out: Slot[] = [];
  const forms = schedule(rows);
  const all = [...drills(rows).values()].filter((d) => cmp(d.due, plus(today, 1)) <= 0);
  const lesson = all.filter((d) => d.phase === 'lesson').sort((a, b) => cmp(a.since, b.since))[0];
  const follow = all.filter((d) => d.phase === 'drill').sort((a, b) => cmp(a.due, b.due));
  for (const d of [lesson, ...follow].filter(Boolean)) {
    const form = forms.get(d.name)?.form || '?';
    const n = d.items + (d.phase === 'lesson' ? 1 : 0);
    if (out.length + n > DRILL.maxSlots) continue;
    if (d.phase === 'lesson') {
      const rule = leakRule(md, d.name), pairs = leakPairs(rows, d.name);
      out.push({ what: 'lesson', kind: 'lesson', target: d.name, mode: 'teach', note: `opens the test, before its drill items · the pattern: ${rule || '(not in chinese.md)'} · right form: ${form} · his own misses, wrong → right: ${pairs.map(([w, r]) => `${w} → ${r}`).join(' | ') || '(none logged)'}` });
    }
    for (let i = 0; i < d.items; i++) {
      const open = i === d.items - 1;
      out.push({ what: 'drill', kind: 'drill', target: d.name, mode: 'say', open, note: `drill ${i + 1} of ${d.items} on this leak${d.phase === 'lesson' ? ', right after its lesson' : `, taught ${d.lessonDay}`} · right form: ${form} · ${open ? 'OPEN: "open": true; a free answer of two or three sentences (tell someone about a day, a plan, a habit) that needs the structure at least twice, never naming it' : 'a quick situation only this structure answers; unlike the other drill items, change the verb, the length or count, and the sentence type (a question, a negative, a separable verb, a plan vs something done)'}` });
    }
  }
  return out;
}

/** The daily test's items, in priority order and trimmed to TEST_ITEMS here, so the writer gets only what fits:
 *  a burst first (3 items), the due retests (oldest first, up to the retest cap), L words still short of three
 *  situations (each with the situations it has, so the next one differs), the TOCFL items and a listening drill,
 *  the cards since the last test, a word that just reached three (a level up), a second listening drill if room is
 *  left. short: after 3+ missed days, the most overdue retests only. */
export function planItems(files: Files, today: string, o: { short?: boolean; drill?: boolean; play?: boolean } = {}) {
  const rows = readLog(files), out: Slot[] = [], room = () => TEST_ITEMS - out.length;
  // plus.drill: a leak in its drill opens the test (lesson, drill items) and is out of the retests and bursts meanwhile
  const drilled = o.drill ? new Set(drills(rows).keys()) : new Set<string>();
  if (o.drill && !o.short) out.push(...drillSlots(files, today));
  const st = kwStatus(loadKw(files)), reading = sprintReadOnly(files, today);
  const mode = (w: string, read = false): Slot['mode'] => (read || reading.has(key(w)) ? 'read' : 'say');
  const kindOf = (w: string) => (isWord(w) ? 'old' : 'leak');
  const t = table(rows), due = t.filter((x) => cmp(x.due!, today) <= 0 && !drilled.has(x.name));
  const burst = due.find((x) => x.burst);
  if (burst && !o.short) for (let i = 0; i < 3; i++) out.push({ what: 'burst', kind: 'burst', target: burst.name, mode: 'say', note: `failed three tests in a row: a fast situation that needs its right form (${burst.form || '?'})${i ? `, unlike the other burst items` : ''}` });
  for (const x of due.filter((x) => x !== burst).slice(0, Math.min(retestCap(files, today), room())))
    out.push({ what: 'retest', kind: kindOf(x.name), target: x.name, mode: mode(x.name, x.read), note: `due ${x.due} · tries ${x.tries.slice(-4).join('') || '-'} · right form: ${x.form || '?'}${x.read ? ' · he missed it in a listening or TOCFL item' : ''}` });
  if (o.short) return out;
  const taught = new Set([...ankiTargets(files), ...rows.filter((r) => r.kind === 'card').map((r) => key(r.target))]);
  const names = new Set(t.map((x) => x.name));
  const since = new Set(cardsSinceTest(rows).map(key));
  const lw = [...st].filter(([w, [s, d]]) => s === 'L' && taught.has(w) && !names.has(w) && !since.has(w) && cmp(d, plus(today, -2)) <= 0)
    .map(([w, [, d]]) => ({ w, d, sit: situations(rows, w, d) })).sort((a, b) => a.sit.length - b.sit.length || cmp(a.d, b.d));
  for (const x of lw.slice(0, Math.min(3, room())))
    out.push({ what: 'learning', kind: 'old', target: x.w, mode: mode(x.w), note: `${x.sit.length}/${SITUATIONS} situations${x.sit.length ? ` · already: ${x.sit.join(', ')}; a new situation at the same level, unlike those` : ''}` });
  const tocfl = cmp(today, TOCFL_DATE) <= 0 ? 3 : 2;
  for (let i = 0; i < tocfl && room(); i++) out.push({ what: 'tocfl', kind: 'tocfl', target: '', mode: 'choice', note: 'a TOCFL Band B item (see the TOCFL rules)' });
  if (room()) out.push({ what: 'listen', kind: 'listen', target: '', mode: 'hear', note: 'a listening drill (see the listening rules)' });
  for (const w of [...since].filter((w) => st.get(w)?.[0] !== 'K').slice(0, room()))
    out.push({ what: 'card', kind: 'new', target: w, mode: mode(w), note: 'carded since the last test' });
  const held = [...st].filter(([, [s, d]]) => s === 'K' && cmp(d, plus(today, -30)) >= 0).map(([w]) => w)
    .filter((w) => situations(rows, w, plus(today, -60)).length >= SITUATIONS);
  if (held.length && room()) out.push({ what: 'holds', kind: 'old', target: held[held.length - 1], mode: mode(held[held.length - 1]), note: 'a word that holds: a level up (a harder situation, a competing word, a longer answer)' });
  if (room()) out.push({ what: 'listen', kind: 'listen', target: '', mode: 'hear', note: 'a second listening drill' });
  // plus.play: the test ends on a quick round of Order it, on top of the ten (each takes seconds)
  if (o.play) out.push(...orderSlots(files, today, { drill: o.drill }));
  return out;
}

/** The plan as the writer reads it: one numbered line per item, each to be written, in this order. */
export function planText(files: Files, today: string, slots: Slot[], o: { short?: boolean; drill?: boolean; play?: boolean } = {}) {
  const rows = readLog(files), drilled = o.drill ? drills(rows) : new Map();
  const due = table(rows).filter((x) => cmp(x.due!, today) <= 0 && !drilled.has(x.name));
  const shown = slots.filter((s) => s.what === 'retest').length;
  const how: Record<Slot['mode'], string> = {
    say: 'SAY: a situation he answers in Chinese',
    read: 'READ: a `read` item, a short written line (a notice, a news sentence, a message) holding the target, the ask "Tell me in English exactly what it says"; never a situation he answers by speaking',
    choice: 'TOCFL: kind tocfl, four choices',
    hear: 'LISTEN: kind listen, an exchange in hear',
    teach: 'LESSON: kind lesson, a teaching step (rule, pull, pairs; see the lesson rules), nothing to answer',
    order: 'ORDER: kind order, a sentence cut into tiles he puts in order (see the Order-it rules)',
  };
  const out = [`Exactly ${slots.length} item(s), one for each numbered line, in this order. Every line must be in the test; add nothing else. Use each line's kind and target exactly as written (a blank target: pick one of the plan's words where it fits, else "TOCFL reading", "TOCFL listening" or "listening").`];
  slots.forEach((s, i) => out.push(`${i + 1}. ${s.what} · kind ${s.kind} · target ${s.target || '(blank)'} · ${how[s.mode]} · ${s.note}`));
  if (due.length > shown) out.push(`(${due.length - shown} more retest(s) due wait for the next test.)`);
  if (o.short) out.push('A comeback after missed days: only these, nothing new, no listening or TOCFL items. Easy to finish.');
  const sp = sprintFile(files, today);
  if (sp) out.push(`Sprint on (${sp}): READ lines are its R words (read only). ${sprintRule(files, sp, 'Tests') || ''}`.trim());
  return out.join('\n') + '\n';
}

export function dailyPlan(files: Files, today: string, o: { short?: boolean; drill?: boolean; play?: boolean } = {}) {
  return planText(files, today, planItems(files, today, o), o);
}

/** What a written test leaves out of its plan (nothing: []): a planned target missing, an R word or a word he
 *  failed to recognize written as something he says, a retest given a kind that doesn't move its schedule. */
/** A second try at a test sends only what it fixed: {fix: {"3": item | null}, add: [items]} applied to the first try's
 *  items (numbers from 1; null drops the item). A whole {items: [...]} is taken as it is. */
export function patchItems(prev: Record<string, unknown>[], out: Record<string, unknown>): Record<string, unknown>[] {
  if (Array.isArray(out.items)) return out.items as Record<string, unknown>[];
  const fix = (out.fix && typeof out.fix === 'object' ? out.fix : {}) as Record<string, unknown>;
  const items: (Record<string, unknown> | null)[] = prev.map((it, i) => {
    const f = fix[String(i + 1)];
    return f === undefined ? it : f && typeof f === 'object' ? (f as Record<string, unknown>) : null;
  });
  const add = Array.isArray(out.add) ? (out.add as unknown[]).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];
  return [...items.filter((x): x is Record<string, unknown> => !!x), ...add];
}

export function planProblems(slots: Slot[], doc: TestDoc) {
  const items = [...(doc.items ?? [])], problems: string[] = [];
  for (const s of slots) {
    if (!s.target) continue;
    const drill = s.kind === 'lesson' || s.kind === 'drill' || s.kind === 'order';
    const i = items.findIndex((it) => key(String(it.target ?? '')) === key(s.target) && (drill ? it.kind === s.kind : TEST_KINDS.includes(String(it.kind)) && it.kind !== 'drill'));
    if (i < 0) {
      problems.push(drill ? `plan item ${s.target} (${s.what}) is missing, or its kind isn't ${s.kind}` : `plan item ${s.target} (${s.what}) is missing, or its kind isn't one of ${TEST_KINDS.filter((k) => k !== 'drill').join(', ')}`);
      continue;
    }
    const [it] = items.splice(i, 1);
    if (s.mode === 'read' && !it.read) problems.push(`${s.target} must be a READ item (a written line in \`read\`)`);
  }
  if (slots[0]?.kind === 'lesson' && doc.items?.[0]?.kind !== 'lesson') problems.push('the lesson must be the first item');
  return problems;
}

// ---------- Order it (plus.play) ----------
// A sentence he should be able to say, cut into tiles and shuffled; he puts them back in order. The writer gives the
// sentence's tiles in their right order and any other order that is just as natural; code checks the tiles, adds the
// orders a rule can vouch for, deals the shuffle and grades on the board (no AI). It targets his word-order leaks (the
// way English pulls the order: how long after the verb, 跟 + person before it), so it never moves a retest: putting
// tiles in order is recognizing the pattern, not producing it. Logged as kind order.
export const ORDER = { items: 2, minTiles: 5, maxTiles: 7, maxChars: 8, clock: 15 };
/** A leak about where things go in the sentence (Leaks 1 in chinese.md: English word order). */
export const WORD_ORDER = /before the verb|after the verb|after the modal|separable|reason first|word order/i;
/** The word-order leaks most worth an Order it today, best first: a retest due by tomorrow or a drill on now, then one
 *  whose last result was a miss, then the rest; among equals, the one he had in Order it longest ago, then the weakest. */
export function orderTargets(files: Files, today: string, o: { drill?: boolean; n?: number } = {}) {
  const rows = readLog(files), sch = schedule(rows), drilled = o.drill ? drills(rows) : new Map<string, Drill>();
  const names = [...new Set(rows.filter((r) => (TEST_KINDS.includes(r.kind) || WRITING_KINDS.includes(r.kind)) && GRADED.includes(r.result)).map((r) => r.target))]
    .filter((n) => WORD_ORDER.test(n) && isLeak(rows, n));
  const score = (n: string) => {
    const x = sch.get(n), rs = rows.filter((r) => r.target === n && GRADED.includes(r.result) && r.kind !== 'order').sort(sortRows);
    const due = (x?.active && cmp(x.due!, plus(today, 1)) <= 0) || drilled.has(n);
    const missed = rs.length > 0 && rs[rs.length - 1].result !== 'pass';
    const lastOrder = rows.filter((r) => r.target === n && r.kind === 'order').map((r) => r.date).sort(cmp).pop() ?? '';
    const rate = rs.length ? rs.filter((r) => r.result === 'pass').length / rs.length : 0;
    return { n, g: due ? 0 : missed ? 1 : 2, lastOrder, rate };
  };
  return names.map(score).sort((a, b) => a.g - b.g || cmp(a.lastOrder, b.lastOrder) || a.rate - b.rate || cmp(a.n, b.n)).slice(0, o.n ?? ORDER.items).map((x) => x.n);
}
/** The Order-it lines of the plan: each with the pattern, its right form and his own misses, for a new sentence of the
 *  same shape. */
export function orderSlots(files: Files, today: string, o: { drill?: boolean } = {}): Slot[] {
  const rows = readLog(files), md = files.get(MEMORY) ?? '', forms = schedule(rows);
  return orderTargets(files, today, o).map((name): Slot => {
    const pairs = leakPairs(rows, name, 3);
    return { what: 'order', kind: 'order', target: name, mode: 'order', note: `the pattern: ${leakRule(md, name) || name} · right form: ${forms.get(name)?.form || '?'} · his own misses, wrong → right: ${pairs.map(([w, r]) => `${w} → ${r}`).join(' | ') || '(none logged)'}` };
  });
}
const ORDER_PUNCT = /[\s，。？！、；：,.?!;:「」『』"“”]/g;
/** a tile that is just the subject: a pronoun, or someone of his (我室友, 我朋友), or a name */
const SUBJECT = /^(?:(?:我|你|妳|您|他|她)們?(?:的)?(?:朋友|室友|同學|同事|老師|教練|老闆|房東|爸爸|媽媽|哥哥|姐姐|姊姊|弟弟|妹妹|女朋友|男朋友|家人|阿嬤|阿公|奶奶|爺爺|阿姨|叔叔)?|大家|[A-Z][a-z]+)$/;
const WHEN = /^(?:每個?)?(今天|昨天|明天|前天|後天|今晚|早上|中午|下午|晚上|剛剛|剛才|現在|平常|平日|每天|週末|這個週末|上個週末|今年|去年|明年|這禮拜|上禮拜|下禮拜|上個月|下個月|這個月|禮拜[一二三四五六天日]|星期[一二三四五六天日]|週[一二三四五六日])/;
const seqKey = (s: string[]) => s.join('\u0001');
/** Is b the same tiles as a, in any order? */
const sameTiles = (a: string[], b: string[]) => a.length === b.length && seqKey([...a].sort()) === seqKey([...b].sort());
/** Every order the board accepts: the right one, the writer's others, and for each, the subject and a when-word at its
 *  start swapped (我昨天… / 昨天我…: both natural in every sentence). */
export function orderAccepts(tiles: string[], also: string[][] = []) {
  const out: string[][] = [];
  const add = (s: string[]) => {
    if (!out.some((x) => seqKey(x) === seqKey(s))) out.push(s);
  };
  for (const s of [tiles, ...also.filter((a) => sameTiles(tiles, a))]) {
    add(s);
    if (s.length > 2 && ((SUBJECT.test(s[0]) && WHEN.test(s[1])) || (WHEN.test(s[0]) && SUBJECT.test(s[1])))) add([s[1], s[0], ...s.slice(2)]);
  }
  return out;
}
/** A sequence of tiles graded: pass when it is one of the accepted orders. */
export const orderGrade = (accept: string[][], seq: string[]) => (accept.some((a) => seqKey(a) === seqKey(seq)) ? 'pass' : 'fail');
/** The shuffle he starts from, as indices into tiles: never an accepted order, and with as few tiles as can be in their
 *  right place or right after the tile they follow (so the answer doesn't show through). The same tiles always deal
 *  the same way (seeded), so a refresh doesn't reshuffle. */
export function orderDeal(tiles: string[], accept: string[][]) {
  let h = 2166136261;
  for (const c of seqKey(tiles)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return (h >>> 0) / 4294967296;
  };
  const n = tiles.length;
  let best: number[] | null = null, bestScore = Infinity;
  for (let t = 0; t < 60; t++) {
    const p = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    if (orderGrade(accept, p.map((i) => tiles[i])) === 'pass') continue;
    const score = p.filter((v, i) => v === i).length * 2 + p.filter((v, i) => i > 0 && p[i - 1] === v - 1).length;
    if (score < bestScore) (best = p), (bestScore = score);
    if (!score) break;
  }
  return best ?? [...Array(n).keys()].reverse();
}
/** An Order-it item set right by code: tiles trimmed of spaces and punctuation, the model rebuilt from them, the other
 *  orders kept only when they are the same tiles, then the accepted orders, the deal and the clock. */
export function orderRepair(doc: TestDoc) {
  const said: string[] = [];
  const clean = (a: unknown) => (Array.isArray(a) ? a : []).map((t) => String(t ?? '').replace(ORDER_PUNCT, '')).filter(Boolean);
  for (const it of (doc.items ?? []).filter((x) => x.kind === 'order')) {
    const tiles = clean(it.tiles);
    const also = (Array.isArray(it.also) ? it.also : []).filter(Array.isArray).map(clean);
    const kept = also.filter((a) => sameTiles(tiles, a) && seqKey(a) !== seqKey(tiles));
    if (kept.length < also.length) said.push(`order ${it.target}: ${also.length - kept.length} other order(s) dropped (not other orders of the same tiles)`);
    const end = /[？！?!]$/.exec(String(it.model ?? '').trim())?.[0].replace('?', '？').replace('!', '！') ?? (/[嗎呢]$/.test(tiles[tiles.length - 1] ?? '') ? '？' : '。');
    const accept = orderAccepts(tiles, kept);
    Object.assign(it, { tiles, also: kept, model: tiles.join('') + end, accept, deal: tiles.length > 1 ? orderDeal(tiles, accept) : [0], clock: ORDER.clock });
  }
  return said;
}
const FLOATERS = new Set(['都', '也', '就', '還', '很', '再', '又', '才', '先', '只', '常', '一起']);
/** What is wrong with an Order-it item (after orderRepair): the tiles, the English, the line shown after a miss. */
export function orderProblems(it: Record<string, unknown>, n: number) {
  const p: string[] = [], tiles = Array.isArray(it.tiles) ? (it.tiles as string[]) : [];
  if (tiles.length < ORDER.minTiles || tiles.length > ORDER.maxTiles) p.push(`item ${n}: an order item needs ${ORDER.minTiles}–${ORDER.maxTiles} tiles`);
  const long = tiles.filter((t) => [...t].length > ORDER.maxChars);
  if (long.length) p.push(`item ${n}: tiles too long (${long.join(', ')}): ${ORDER.maxChars} characters at most`);
  const loose = tiles.filter((t) => FLOATERS.has(t) && !String(it.target ?? '').includes(t));
  if (loose.length) p.push(`item ${n}: ${loose.join(', ')} alone can sit in more than one place: join it to the word it goes with`);
  if (new Set(tiles).size < tiles.length - 1) p.push(`item ${n}: too many tiles alike`);
  // a tile that pins its neighbor gives the answer away: 兩個小時的 must be followed by its noun, 等我嗎 must go last
  const pin = tiles.filter((t) => [...t].length > 1 && /^的|的$/.test(t));
  if (pin.length) p.push(`item ${n}: ${pin.join(', ')}: 的 at the edge of a tile shows which tile it sits next to: write the sentence without it`);
  const part = tiles.filter((t) => [...t].length > 1 && /[嗎呢吧]$/.test(t));
  if (part.length) p.push(`item ${n}: the last word of ${part.join(', ')} goes on a tile of its own`);
  if (!String(it.ask ?? '').trim() || /[㐀-鿿]/.test(String(it.ask ?? ''))) p.push(`item ${n}: an order item's ask is the meaning in English, no Chinese`);
  if (!String(it.explain ?? '').trim()) p.push(`item ${n}: an order item needs explain`);
  if (((it.accept as unknown[]) ?? []).length > 4) p.push(`item ${n}: too many right orders: fewer, longer tiles`);
  return p;
}
/** Order-it items named in problems, taken out of the test (the last try: a bad one is dropped, never the test). */
export function orderDrop(doc: TestDoc, problems: string[]) {
  const items = doc.items ?? [];
  const bad = new Set(problems.map((p) => Number(/^item (\d+):/.exec(p)?.[1]) - 1).filter((i) => items[i]?.kind === 'order'));
  if (!bad.size) return [];
  doc.items = items.filter((_, i) => !bad.has(i));
  return [`! order item(s) left out: ${[...bad].map((i) => `${items[i].target} (${problems.filter((p) => p.startsWith(`item ${i + 1}:`)).map((p) => p.replace(/^item \d+: /, '')).join('; ')})`).join(', ')}`];
}
/** A retest whose clean pass in this test retires it (the second clean in a row, on or after its due day): the board
 *  marks that moment (plus.play). Set by code on the first item of each such target. */
export function stampBeat(files: Files, doc: TestDoc) {
  const sch = schedule(readLog(files)), seen = new Set<string>();
  for (const it of doc.items ?? []) {
    const t = String(it.target ?? '');
    if (!['old', 'leak', 'new'].includes(String(it.kind)) || seen.has(t)) continue;
    seen.add(t);
    const x = sch.get(t);
    if (x?.active && x.streak >= 1 && !x.burst) it.beat = true;
  }
}

/** Every field the board reads from board/data that the engine owns. */
export function boardPayload(files: Files, today: string) {
  const l = loadKw(files), rows = readLog(files);
  const q = loadQueue(files);
  rank(files, q, today);
  const old = JSON.parse(files.get(BOARD_DATA) ?? '{}');
  const words: Record<string, number> = {}, tests: Record<string, [number, number]> = {};
  for (const [d, n] of Object.entries(old.words ?? {})) if (cmp(d, LOGGED_FROM) < 0) words[d] = n as number;
  for (const [d, v] of Object.entries(old.tests ?? {})) if (cmp(d, LOGGED_FROM) < 0) tests[d] = v as [number, number];
  for (const r of rows) {
    if (cmp(r.date, LOGGED_FROM) < 0) continue;
    if (r.kind === 'card') words[r.date] = (words[r.date] ?? 0) + 1;
    else if (TEST_KINDS.includes(r.kind) && ['pass', 'partial', 'fail'].includes(r.result)) {
      const [p, g] = tests[r.date] ?? [0, 0];
      tests[r.date] = [p + (r.result === 'pass' ? 1 : 0), g + 1];
    }
  }
  return { total: kwTotal(l), nextUp: q.nextUp.map(([w, p, g, lane, tag]) => (tag ? [w, p, g, LANES[lane], tag] : [w, p, g, LANES[lane]])), words, tests, uses: situationCounts(files), updated: today };
}

/** Python's json.dumps(x, ensure_ascii=False, indent=1), for comparing with push.json. */
export function pyJson(x: unknown, indent = 1, level = 0): string {
  const pad = ' '.repeat(indent * (level + 1)), end = ' '.repeat(indent * level);
  if (Array.isArray(x)) return x.length ? '[\n' + x.map((v) => pad + pyJson(v, indent, level + 1)).join(',\n') + '\n' + end + ']' : '[]';
  if (x && typeof x === 'object') {
    const e = Object.entries(x);
    return e.length ? '{\n' + e.map(([k, v]) => pad + JSON.stringify(k) + ': ' + pyJson(v, indent, level + 1)).join(',\n') + '\n' + end + '}' : '{}';
  }
  return JSON.stringify(x);
}

// ---------- changes (used once the website is the source) ----------
/** words.py card: the word is being taught today. */
export function card(files: Files, word: string, today: string) {
  const out = [];
  const sents = savedSentences(files, word);
  out.push(sents.length ? 'His saved sentences (put them first in the card):' : 'No saved sentences.');
  for (const s of sents) out.push('  ' + s);
  const l = loadKw(files), idx = kwIndex(l), k = key(word);
  if (idx.has(k)) l[idx.get(k)!] = `${kwGet(l, idx.get(k)!)[0]}\tL\t${today}`;
  else l.push(`${k}\tL\t${today}`);
  kwSave(files, l);
  appendLog(files, [{ date: today, target: k, kind: 'card', result: '-', note: '' }]);
  const q = loadQueue(files);
  const where = q.remove(word);
  const sp = sprintFile(files, today);
  if (sp) {
    const text = lines(files.get(sp)!);
    for (const [i, w, , , done] of sprintWords(files, sp)) {
      if (key(w) === k && !done) {
        text[i] += ' ✓';
        files.set(sp, text.join('\n'));
      }
    }
  }
  q.save(files, today);
  out.push(`${word} → L ${today}` + (where ? `; out of ${where}` : ''));
  out.push('Suggested next: ' + q.nextUp.slice(0, 3).map(([w, p, g]) => `${w} (${p} — ${g})`).join(' · '));
  const waiting = waitingTest(readLog(files));
  if (waiting) out.push(`Test ${waiting} is on the board.`);
  else out.push('The next daily test comes at 5:30 am.');
  return out.join('\n');
}

/** words.py add: queue words, one [lane, 'word · pinyin · gloss · source'] each. */
export function addWords(files: Files, items: [string, string][], today: string) {
  const q = loadQueue(files), st = kwStatus(loadKw(files)), out = [];
  for (const [lane, line] of items) {
    const f = line.replace(/^[- ]+/, '').split(' · ').map((x) => x.trim());
    if (f.length >= 2 && /^\d+$/.test(f[f.length - 2])) f.splice(f.length - 2, 1);
    const word = f[0], sources = f[f.length - 1].split(',').map((s) => s.trim());
    if (st.get(key(word))?.[0] === 'K') { out.push(`skip ${word}: already K`); continue; }
    out.push(q.add(lane.trim(), word, f.length > 2 ? f[1] : '', f.slice(2, -1).join(' · '), sources));
  }
  q.save(files, today);
  return out.join('\n');
}

/** words.py log (file_rows): graded rows in, known-word flips applied. */
/** The different situations he used a word correctly in since `from` (when it became L): one per test day, per
 *  essay day, per tutor or chat day. */
export function situations(rows: Row[], word: string, from: string) {
  const out = new Set<string>();
  for (const r of rows) {
    if (r.result !== 'pass' || key(r.target) !== word || cmp(r.date, from) < 0) continue;
    // a listening drill or a TOCFL choice shows he recognized it, not that he can use it: logged, not counted
    const src = TEST_KINDS.includes(r.kind) ? 'test' : WRITING_KINDS.includes(r.kind) ? (r.kind === 'free' && /^tutor/.test(r.note) ? 'tutor' : r.kind) : null;
    if (src) out.add(`${src} ${r.date}`);
  }
  return [...out].sort();
}
/** For each L word: how many of the three situations it has (Progress shows it). */
export function situationCounts(files: Files) {
  const rows = readLog(files), out: Record<string, number> = {};
  for (const [w, [s, d]] of kwStatus(loadKw(files))) if (s === 'L') out[w] = Math.min(SITUATIONS, situations(rows, w, d).length);
  return out;
}

/** A row that opens or keeps a retest (as `schedule` reads it): a test miss, or a listening or TOCFL miss on a word. */
const opensRetest = (r: Partial<Row>) =>
  (TEST_KINDS.includes(r.kind!) && r.kind !== 'drill' && ['partial', 'fail'].includes(r.result!)) || (EXTRA_KINDS.includes(r.kind!) && r.result === 'fail' && isWord(String(r.target ?? '')));
/** The retests these rows open that have no right form (a `form` row) yet, in the log or among the rows. A retest
 *  without one has nothing to be checked against (the monthly found 15 on Dec 1), so `logRows` refuses them. */
export function formless(files: Files, rows: Partial<Row>[]) {
  const has = new Set([...readLog(files), ...rows].filter((r) => r.kind === 'form' && String(r.note ?? '').trim()).map((r) => String(r.target)));
  return [...new Set(rows.filter(opensRetest).map((r) => String(r.target)))].filter((t) => !has.has(t));
}
const oneLine = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** The right form for a retest a test item opens: the line he heard or read that holds the word (a listening or
 *  reading miss is about understanding it there), else its model answer (a TOCFL item's right choice), else the
 *  natural version his answer got, else what the item checked. */
export function itemForm(it: Record<string, unknown>, a?: Record<string, unknown>) {
  const w = key(String(it.target ?? ''));
  const line = isWord(w) ? [it.hear, it.read].flatMap((t) => String(t ?? '').split('\n')).map((l) => oneLine(l.replace(/^[mfg]\s*[:：]\s*/, ''))).find((l) => key(l).includes(w)) : '';
  return line || oneLine(it.model) || (Array.isArray(it.choices) && Number.isInteger(it.key) ? oneLine(it.choices[it.key as number]) : '') || oneLine(a?.natural) || oneLine(it.check);
}
/** For the retests already open without a right form: one from the natural version of his latest miss on it (the
 *  part after → in the row's note). The rows to log (kind form); the targets with nothing to take it from stay out. */
export function formBackfill(files: Files) {
  const rows = readLog(files), has = new Set(rows.filter((r) => r.kind === 'form' && r.note.trim()).map((r) => r.target));
  const out: Partial<Row>[] = [];
  for (const x of schedule(rows).values()) {
    if (!x.active || has.has(x.name)) continue;
    // a listening miss's natural is the answer to its question, not the word in use: those are done by hand
    const miss = rows.filter((r) => r.target === x.name && opensRetest(r) && !EXTRA_KINDS.includes(r.kind) && r.note.includes(' → ')).pop();
    const form = miss ? oneLine(miss.note.split(' → ').slice(1).join(' → ').replace(/\s*\(\d+ s\)\s*$/, '')) : '';
    // a reading item's natural is English: no right form for the word in it
    if (form && key(form).includes(key(x.name))) out.push({ date: miss!.date, target: x.name, kind: 'form', result: '-', note: form });
  }
  return out;
}

export function logRows(files: Files, rows: Partial<Row>[]) {
  const missing = formless(files, rows);
  if (missing.length) return `Not logged: no right form for ${missing.join(', ')}. Log a form row for each (kind form, the right form in the note) with these rows.`;
  appendLog(files, rows);
  const l = loadKw(files), idx = kwIndex(l), flips = [];
  for (const r of rows) {
    const k = key(r.target!);
    if (!idx.has(k) || !['pass', 'fail'].includes(r.result!)) continue;
    const [w, s, d] = kwGet(l, idx.get(k)!);
    if (r.result === 'pass' && s === 'L' && situations(readLog(files), k, d).length >= SITUATIONS) { l[idx.get(k)!] = `${w}\tK\t${r.date}`; flips.push(`${w} L→K (${SITUATIONS} situations)`); }
    else if (r.result === 'fail' && s === 'K' && TEST_KINDS.includes(r.kind!)) { l[idx.get(k)!] = `${w}\tL\t${r.date}`; flips.push(`${w} K→L`); }
  }
  if (flips.length) kwSave(files, l);
  return `Logged ${rows.length} row(s).` + (flips.length ? ` Known words: ${flips.join(', ')}.` : '');
}

// ---------- the nightly, ported from words.py (merge, kit, file_cards, ingest, send) ----------
/** Where the card and test rules, his leaks and the Known components live: the system's own text. */
export const MEMORY = 'chinese.md';
export const LEDGER = 'cards-filed.tsv';

function shortGloss(meaning: string) {
  let m = meaning.replace(/\s+/g, ' ').trim();
  if (m.length > 60) m = m.split(';')[0].trim();
  return m.slice(0, 70).replace(/[ ,;]+$/, '');
}

function brainEntry(r: BrainRow, q: Queue, status: Map<string, [string, string]>): [string | null, string | null] {
  const w = key(r.word), meaning = r.meaning.trim();
  if (r.now === 'F') {
    if (/^\p{Lu}/u.test(meaning) && !meaning.slice(0, 6).includes('(Tw)') && !TAIWAN_WORDS.has(w)) return [null, 'proper noun'];
    if ([...w].length === 1 && [...status.keys(), ...[...q.entries()].map(([, e]) => key(e.word))].some((x) => x.includes(w) && x !== w)) return [null, 'covered by a longer word'];
  }
  const lane = meaning.includes('(Tw)') || TAIWAN_WORDS.has(w) ? 'Taiwan' : 'Life';
  const sources = ['Brain', ...(r.saved.trim() ? ['saved'] : [])];
  return [q.add(lane, w, r.pinyin.trim(), shortGloss(meaning), sources), null];
}

/** The words Plus teaches with a card (his Anki collection's targets and the cards filed in the log): the only L words
 *  the 14-day hold keeps at L when Chinese Brain says K. 一起, Dec 4 2026: an L a demo stamped (K since September) and
 *  his K right after it kept being sent back. */
export function cardWords(files: Files) {
  return new Set([...ankiTargets(files), ...readLog(files).filter((r) => r.kind === 'card').map((r) => key(r.target))]);
}
/** words.py merge: Chinese Brain exports (their texts, oldest first) into known-words.txt and the queue. */
export function merge(files: Files, exports: string[], today: string) {
  const l = loadKw(files);
  const q = loadQueue(files);
  const cards = cardWords(files);
  const log: Record<string, string[]> = { added: [], flipped: [], removed: [], kept_L: [], file_newer: [], dequeued: [], repeat: [], saved: [], queued: [], skipped: [] };
  const cutoff = plus(today, -14);
  const before = kwTotal(l);
  const repeated = new Set<string>();
  const times = kwTimes(files);
  for (const text of exports) {
    const [rows, edate, full] = readExport(text);
    for (const r of rows) {
      const { word: w, now, was } = r;
      if (!w) continue;
      const date = r.date || edate;
      if (r.saved.trim()) log.saved.push(`${w} (${now})`);
      const idx = kwIndex(l), k = key(w);
      const have = idx.has(k) ? kwGet(l, idx.get(k)!) : null;
      // the newer change wins: to the minute when both times are known, else by day (a tie goes to Chinese Brain)
      if (have && (times[k] && r.at ? times[k] > r.at : cmp(have[2], date) > 0)) {
        if (have[1] !== now) log.file_newer.push(`${have[0]}: file ${have[1]} (${have[2]}), Chinese Brain ${now} (${date})`);
        continue;
      }
      const [name, queued] = q.find(w);
      if (queued && r.saved.trim() && !queued.sources.includes('saved')) {
        queued.sources.push('saved');
        q.changed = true;
      }
      if (now === 'K') {
        if (!have) { l.push(`${k}\tK\t${date}`); log.added.push(`${k} K`); }
        // the 14-day hold is for a word Plus is teaching (it has a card); an L he set himself in Chinese Brain is his to undo
        else if (have[1] === 'L' && cmp(have[2], cutoff) >= 0 && cards.has(k)) { log.kept_L.push(`${have[0]} (L since ${have[2]})`); continue; }
        else if (have[1] !== 'K') { l[idx.get(k)!] = `${have[0]}\tK\t${date}`; log.flipped.push(`${have[0]} ${have[1]}→K`); }
        if (queued && q.remove(w)) log.dequeued.push(`${w} (${name})`);
      } else if (now === 'L') {
        const wasLearning = have !== null && have[1] === 'L' && cmp(have[2], date) < 0;
        if (!have) { l.push(`${k}\tL\t${date}`); log.added.push(`${k} L`); }
        else if (have[1] !== 'L') { l[idx.get(k)!] = `${have[0]}\tL\t${date}`; log.flipped.push(`${have[0]} ${have[1]}→L`); }
        if (cards.has(k) || wasLearning) {
          if (queued && q.remove(w)) log.dequeued.push(`${w} (${name}; has a card)`);
        } else if (queued) {
          if (was !== 'L' && !full && !repeated.has(k)) { repeated.add(k); queued.sources.push('Brain'); q.changed = true; log.repeat.push(w); }
        } else {
          const [done, why] = brainEntry(r, q, kwStatus(l));
          (done ? log.queued : log.skipped).push(done ?? `${w} (${why})`);
        }
      } else if (now === 'F') {
        if (have) { l.splice(idx.get(k)!, 1); log.removed.push(`${have[0]} (was ${have[1]}, now F)`); }
        if (queued) {
          if (was !== 'F' && !full && !repeated.has(k)) { repeated.add(k); queued.sources.push('Brain'); q.changed = true; log.repeat.push(w); }
        } else if (!q.parked(w)) {
          const [done, why] = brainEntry(r, q, kwStatus(l));
          (done ? log.queued : log.skipped).push(done ?? `${w} (${why})`);
        }
      } else if (now === '-' && ['K', 'L', 'F'].includes(was)) {
        if (have) { l.splice(idx.get(k)!, 1); log.removed.push(`${have[0]} (off his list)`); }
        if (queued && q.remove(w)) log.dequeued.push(`${w} (${name})`);
      }
    }
  }
  kwSave(files, l, null); // his own marks: their times are his, not Plus's
  q.save(files, today);
  const out = [`known-words.txt: ${before} → ${kwTotal(l)} entries`];
  for (const [k, v] of Object.entries(log)) if (v.length) out.push(`${k}: ${[...new Set(v)].join(' · ')}`);
  return out;
}

/** A section of chinese.md by its ### title. */
export function mdSection(md: string, title: string) {
  const m = md.match(new RegExp('^### ' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\n([\\s\\S]*?)(?=^### |^## |^---)', 'm'));
  return m ? m[1].trim() : '';
}

/** words.py kit: what cards are written from (board/cardkit). */
export function kit(files: Files, today: string) {
  const md = files.get(MEMORY) ?? '';
  const comp = md.match(/\*\*Known components\*\*[^:]*:\s*(.+)/);
  const known: string[] = [], learning: string[] = [];
  for (const x of loadKw(files)) {
    const p = x.split('\t');
    if (x.startsWith('#') || p.length < 2) continue;
    if (p[1].trim() === 'K') known.push(p[0].trim());
    else if (p[1].trim() === 'L') learning.push(p[0].trim());
  }
  const sp = sprintFile(files, today);
  const saved: Record<string, string[]> = {};
  for (const f of exportNames(files)) {
    for (const r of readExport(files.get(f)!)[0]) {
      for (const s of r.saved.split('‖').map((x) => x.trim())) {
        if (!s) continue;
        const list = (saved[key(r.word)] ??= []);
        if (!list.includes(s)) list.push(s);
      }
    }
  }
  return {
    v: 1,
    spec: '### Card structure\n' + mdSection(md, 'Card structure') + '\n\n### Voice\n' + mdSection(md, 'Voice'),
    sprint: sp ? sprintRule(files, sp, 'Cards') : '',
    components: comp ? comp[1].trim().replace(/\.$/, '') : '',
    chars: known.filter((w) => [...w].length === 1).join(''),
    known: known.join(' '),
    learning: learning.join(' '),
    // his mistake patterns, so a card for a word that touches one warns him in his own words (lane G, Dec 2026)
    patterns: ['Leaks (attack these)', 'Watch list'].map((t) => mdSection(md, t)).filter(Boolean).join('\n'),
    saved: Object.fromEntries(Object.entries(saved).filter(([, x]) => x.length)),
  };
}

/** The day he carded it where he was, turning over at 4 am like the board. A stamp with no offset (…Z) is read in
 *  Taipei, as the Mac did. */
export function boardDay(stamp: string) {
  const m = String(stamp).match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?)(Z|[+-]\d\d:\d\d)?$/);
  if (!m) return String(stamp).slice(0, 10);
  const t = Date.parse(m[1] + (m[2] ?? 'Z'));
  if (Number.isNaN(t)) return String(stamp).slice(0, 10);
  const off = !m[2] || m[2] === 'Z' ? 480 : (m[2][0] === '-' ? -1 : 1) * (Number(m[2].slice(1, 3)) * 60 + Number(m[2].slice(4, 6)));
  return new Date(t + (off - 240) * 60_000).toISOString().slice(0, 10);
}

/** words.py file_cards: every card he marked Carded and nobody filed yet, oldest first, filed on the day he carded
 *  it; the components he said he knows go into Known components. `cards` and `notes` are the docs by id. */
export function fileCards(files: Files, cards: Record<string, Record<string, unknown>>, notes: Record<string, Record<string, unknown>>, today: string) {
  const ledger = files.get(LEDGER) ?? '';
  const filed = new Set(lines(ledger).filter((x) => x.trim() && !x.startsWith('#')).map((x) => x.split('\t')[0]));
  const said: string[] = [], todo: [number, string, Record<string, unknown>][] = [];
  for (const [id, d0] of Object.entries(cards)) {
    let d = d0;
    if (!d?.word) continue;
    const n = notes[id];
    if (n) {
      const nw = String(n.word ?? '').replace(/<[^>]+>|&nbsp;/g, ' ').trim();
      if (nw && /[\u3400-\u9fff]/.test(nw) && nw !== d.word) d = { ...d, word: nw };
    }
    if (d.carded && !filed.has(id)) {
      const m = String(d.carded).match(/(Z|[+-]\d\d:\d\d)$/);
      const t = Date.parse(m ? String(d.carded) : String(d.carded) + '+08:00');
      todo.push([Number.isNaN(t) ? -Infinity : t, id, d]);
    } else if (!d.carded && filed.has(id)) said.push(`! ${d.word} was filed, then un-carded on the board: it stays logged`);
  }
  todo.sort((a, b) => a[0] - b[0] || cmp(a[1], b[1]));
  let led = ledger || '# cards filed from the board: doc id, word, carded (on the board), filed\n';
  const knows: string[] = [];
  for (const [, id, d] of todo) {
    const day = boardDay(String(d.carded));
    card(files, String(d.word), day);
    if (!led.endsWith('\n')) led += '\n';
    led += [id, d.word, d.carded, today].join('\t') + '\n';
    for (const [c, v] of Object.entries((d.knows as Record<string, unknown>) ?? {})) if (v === true) knows.push(c);
    said.push(`filed ${d.word} (${day})`);
  }
  if (todo.length) files.set(LEDGER, led);
  if (knows.length) {
    const md = files.get(MEMORY) ?? '';
    const m = md.match(/(\*\*Known components\*\*[^:]*:\s*)(.+?)\.?\n/);
    const have = m ? m[2].split(/\s+/) : [];
    const fresh = [...new Set(knows)].filter((c) => !have.includes(c));
    if (fresh.length && !m) said.push('! No **Known components** line in chinese.md: add by hand: ' + fresh.join(' '));
    else if (fresh.length && m) {
      const at = m.index! + m[1].length;
      files.set(MEMORY, md.slice(0, at) + [...have, ...fresh].join(' ') + md.slice(at + m[2].length));
      said.push('Known components + ' + fresh.join(' '));
    }
  }
  return said;
}

type TestDoc = { id?: string; done?: string | null; filed?: string | null; title?: string; items?: Record<string, unknown>[]; [k: string]: unknown };
/** words.py ingest: file a test he answered. Returns the answers nobody graded (to grade, then logRows). */
export function ingest(files: Files, doc: TestDoc, today: string) {
  const rows = readLog(files);
  if (rows.some((r) => r.kind === 'graded' && r.target === doc.id)) return { said: [`Test ${doc.id} is already filed.`], open: [] };
  if (!doc.done) return { said: [`Test ${doc.id} is not finished.`], open: [] };
  const fresh: Partial<Row>[] = [], open: { item: Record<string, unknown>; a: Record<string, unknown> }[] = [];
  const forms = new Map<string, string>();
  for (const it of doc.items ?? []) {
    for (const a of [it, ...(it.retry ? [it.retry as Record<string, unknown>] : [])]) {
      if (a.answer && RESULTS.includes(String(a.result))) {
        if (!forms.has(String(it.target))) forms.set(String(it.target), itemForm(it, a));
        const when = String(a.at || doc.done || today).slice(0, 10);
        // a drill's open answer is marked, so the drill can tell free production from a forced one
        let note = (it.kind === 'drill' && it.open ? 'open: ' : '') + String(a.answer) + (a.natural && a.natural !== a.answer ? ` → ${a.natural}` : '');
        if (a.secs) note += ` (${a.secs} s)`;
        fresh.push({ date: when, target: String(it.target), kind: String(it.kind), result: String(a.result), note });
      } else if (a.answer) open.push({ item: it, a });
    }
  }
  const said: string[] = [];
  // a miss opens its retest with that item's model answer as the right form (logRows refuses a retest without one)
  for (const t of formless(files, fresh)) if (forms.get(t)) fresh.unshift({ date: fresh.find((r) => r.target === t)!.date, target: t, kind: 'form', result: '-', note: forms.get(t) });
  if (fresh.length) said.push(logRows(files, fresh));
  const secs = (doc.items ?? []).map((a) => Number(a.secs)).filter((x) => x > 0).sort((a, b) => a - b);
  const med = secs.length ? (secs.length % 2 ? secs[(secs.length - 1) / 2] : (secs[secs.length / 2 - 1] + secs[secs.length / 2]) / 2) : null;
  const clean = fresh.filter((r) => r.result === 'pass').length, counted = fresh.filter((r) => r.kind !== 'form' && r.result !== 'none').length;
  return { said, open, graded: { date: today, target: String(doc.id), kind: 'graded', result: '-', note: `${clean} of ${counted} clean` + (med !== null ? ` · median ${Math.round(med)} s` : '') } as Partial<Row> };
}

/** words.py send: what is wrong with a test before it goes out (nothing: []). */
export function testProblems(files: Files, doc: TestDoc, force = false) {
  const problems: string[] = [];
  const waiting = waitingTest(readLog(files));
  if (waiting && !force) problems.push(`test ${waiting} is still open, not filed`);
  const items = doc.items ?? [];
  if (items.length < 1 || items.length > 14) problems.push(`${items.length} items`);
  items.forEach((it, i) => {
    const n = i + 1;
    if (it.kind === 'lesson') {
      for (const f of ['label', 'target', 'rule', 'pull']) if (!String(it[f] ?? '').trim()) problems.push(`item ${n}: a lesson needs ${f}`);
      if (!Array.isArray(it.pairs) || it.pairs.length < 3 || it.pairs.length > 4) problems.push(`item ${n}: a lesson needs 3–4 pairs`);
      return;
    }
    if (it.kind === 'order') {
      for (const f of ['label', 'target']) if (!String(it[f] ?? '').trim()) problems.push(`item ${n}: no ${f}`);
      problems.push(...orderProblems(it, n));
      return;
    }
    for (const f of ['label', 'target', 'kind', 'model', 'check']) if (!it[f]) problems.push(`item ${n}: no ${f}`);
    if (!(it.ask || it.hear)) problems.push(`item ${n}: no ask or hear`);
    if (!ITEM_KINDS.includes(String(it.kind))) problems.push(`item ${n}: kind must be one of ${ITEM_KINDS.join(', ')}`);
    if (it.kind === 'tocfl') {
      const c = it.choices;
      if (!Array.isArray(c) || c.length !== 4 || c.some((x) => !String(x).trim()) || new Set(c.map(String)).size !== 4) problems.push(`item ${n}: a tocfl item needs four different choices`);
      if (!(Number.isInteger(it.key) && (it.key as number) >= 0 && (it.key as number) < 4)) problems.push(`item ${n}: a tocfl item needs key, the right choice's index (0–3)`);
      if (!(it.read || it.hear)) problems.push(`item ${n}: a tocfl item needs read (a passage) or hear (an exchange)`);
    }
    if (it.kind === 'listen' && !it.hear) problems.push(`item ${n}: a listen item needs hear`);
    // "tell me what this notice says" with nothing to read (Dec 1: he could only answer "I can't see the image")
    if (/what (it|this|the \w+) says|tell me in english/i.test(String(it.ask ?? '')) && !(it.read || it.hear || it.overlay || it.scene || it.img)) problems.push(`item ${n}: the ask is about something written, but there is no read line`);
    if (it.kind === 'tocfl' || it.kind === 'listen') return;
    const word = key(String(it.target ?? ''));
    if (/[一-鿿]/.test(word) && key(String(it.ask ?? '') + ' ' + String(it.label ?? '')).includes(word)) problems.push(`item ${n}: the target ${word} is in the prompt`);
  });
  return problems;
}
/** Items whose model answer is one he was already graded to for that target (his answer or its natural version in
 *  the log): the same situation again. The nightly refuses these once, like a plan line left out. */
export function repeatProblems(files: Files, doc: TestDoc) {
  const bare = (s: string) => key(s).replace(/\s*\(\d+ s\)\s*$/, '').replace(/[\s，。？！、,.?!]/g, '');
  const rows = readLog(files).filter((r) => TEST_KINDS.includes(r.kind) || r.kind === 'order');
  return (doc.items ?? []).flatMap((it, i) => {
    const m = bare(String(it.model ?? ''));
    return m.length > 3 && rows.some((r) => r.target === it.target && r.note.split(' → ').some((x) => bare(x) === m)) ? [`item ${i + 1}: the same situation as a test he already answered for ${it.target}: write a new one`] : [];
  });
}
/** The words in a say item's model he hasn't learned, the target and the item's own lines aside: the model answer is
 *  shown to him at once, so it should hand him only words he can use. New = not K or L and holding a character none
 *  of his K or L words has (known-words.txt misses plenty of everyday words like 同事, but not their characters).
 *  `seg` splits a run of characters into words, `has` says a string is a dictionary word (pinyin.ts, the lexicon). */
export function modelNewWords(files: Files, doc: TestDoc, seg: (run: string) => string[], has: (w: string) => boolean) {
  const st = kwStatus(loadKw(files)), out: string[] = [];
  const chars = new Set([...st.keys()].flatMap((w) => [...w]));
  (doc.items ?? []).forEach((it, i) => {
    if (['tocfl', 'listen', 'lesson'].includes(String(it.kind)) || /english/i.test(String(it.ask ?? ''))) return;
    const seen = [it.target, it.ask, it.hear, it.read].map((x) => String(x ?? '')).join(' ');
    const w = [...new Set((String(it.model ?? '').match(/[㐀-鿿]+/g) ?? []).flatMap(seg))].filter((x) => [...x].length > 1 && has(x) && !st.has(key(x)) && !seen.includes(x) && [...x].some((c) => !chars.has(c)));
    if (w.length) out.push(`item ${i + 1}: the model uses ${w.join(', ')}, which he hasn't learned`);
  });
  return out;
}

/** words.py send, once it passes: the test as the board takes it, and the `sent` row logged. */
export function sendTest(files: Files, doc: TestDoc, today: string) {
  const rows = readLog(files);
  const id = doc.id ?? `${today}-${rows.filter((r) => r.kind === 'sent' && r.date === today).length + 1}`;
  const items = (doc.items ?? []).map((it) => {
    const x = { ...it };
    for (const f of ['answer', 'secs', 'result', 'natural', 'why', 'retry']) if (!(f in x)) x[f] = null;
    return x;
  });
  const out = { ...doc, id, sent: doc.sent ?? today, done: null, filed: null, items };
  appendLog(files, [{ date: today, target: id, kind: 'sent', result: '-', note: items.map((it) => String(it.label)).join(' · ') }]);
  return out;
}
