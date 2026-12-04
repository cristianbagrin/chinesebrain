// The new Dashboard's logic, without the page: what the list shows, in what order, and the numbers
// above it. Plain functions on word records, so tests/dash2.test.ts can run them in node.
import type { Status, WordRecord } from '../../../src/shared/types.ts';

export type Filter = Status | 'all';
export type Sort = 'updated' | 'added' | 'looks' | 'stroke';

export const STATUSES: { s: Status; zh: string; en: string; code: 'F' | 'L' | 'K' }[] = [
  { s: 'fresh', zh: '新', en: 'Fresh', code: 'F' },
  { s: 'learning', zh: '學', en: 'Learning', code: 'L' },
  { s: 'known', zh: '熟', en: 'Known', code: 'K' },
];

const DAY = 86_400_000;

/** Pinyin without tone marks, spaces or apostrophes: "zhongwen" finds zhōngwén. */
export const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ\s']/g, '').toLowerCase();

/**
 * Does the word match what was typed? Characters, toneless pinyin, the meaning, or 注音 (when the
 * query has 注音 letters; `zhuyin` gives a word's, worked out by the page).
 */
export function matches(w: WordRecord, query: string, zhuyin?: (w: WordRecord) => string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (w.w.includes(q)) return true;
  // 台 and 臺 are one character to a reader.
  if (/[臺台]/.test(q) && w.w.includes(q.replace(/[臺台]/g, (c) => (c === '臺' ? '台' : '臺')))) return true;
  const pq = plain(q);
  if (pq && plain(w.p ?? '').includes(pq)) return true;
  if ((w.g ?? '').toLowerCase().includes(q)) return true;
  const zq = q.replace(/[\sˊˇˋ˙]/g, '');
  return !!zhuyin && /[ㄅ-ㄩ]/.test(zq) && zhuyin(w).includes(zq);
}

/** Sort key, larger first. "stroke" is the word's length then its characters (a dictionary feel). */
export function sorted(list: WordRecord[], sort: Sort, kept: Map<string, number> = new Map()): WordRecord[] {
  if (sort === 'stroke') return [...list].sort((a, b) => [...a.w].length - [...b.w].length || a.w.localeCompare(b.w, 'zh-Hant-TW'));
  const key = (w: WordRecord) => (sort === 'updated' ? (kept.get(w.w) ?? w.updated) : (w[sort] ?? 0));
  return [...list].sort((a, b) => key(b) - key(a) || a.w.localeCompare(b.w));
}

export function counts(words: WordRecord[]): Record<Filter, number> {
  const out: Record<Filter, number> = { fresh: 0, learning: 0, known: 0, all: words.length };
  for (const w of words) if (w.s in out) out[w.s]++;
  return out;
}

/** The local day of a time, as a number (days since 1970 in this time zone), for heatmaps and streaks. */
export function dayOf(t: number, tz = new Date(t).getTimezoneOffset()): number {
  return Math.floor((t - tz * 60_000) / DAY);
}

/**
 * Stamps per day for the last `days` days, oldest first, ending today: every status you set (from each
 * word's history), the picture of how steadily you collect.
 */
export function heat(words: WordRecord[], days: number, now = Date.now()): number[] {
  const today = dayOf(now);
  const out = Array.from({ length: days }, () => 0);
  for (const w of words)
    for (const x of w.hist ?? []) {
      const i = days - 1 - (today - dayOf(x.t));
      if (i >= 0 && i < days) out[i]++;
    }
  return out;
}

/** Days in a row with at least one stamp, up to today; today still counts as "not yet" until it ends. */
export function streak(words: WordRecord[], now = Date.now()): number {
  const days = new Set<number>();
  for (const w of words) for (const x of w.hist ?? []) days.add(dayOf(x.t));
  let d = dayOf(now);
  if (!days.has(d)) d--; // nothing yet today: yesterday's run still stands
  let n = 0;
  while (days.has(d)) {
    n++;
    d--;
  }
  return n;
}

/** The longest run of days in a row with a stamp, ever (today's run included). */
export function bestStreak(words: WordRecord[]): number {
  const days = [...new Set(words.flatMap((w) => (w.hist ?? []).map((x) => dayOf(x.t))))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Word counts worth a moment: 10, 50, 100, 250, 500, then every 500 to 2,000, then every 1,000. */
export const MILESTONES = [10, 50, 100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 15000, 20000];

/** The last milestone reached and the next one, for `n` words. */
export function milestone(n: number): { got: number; next: number | null } {
  const got = [...MILESTONES].reverse().find((m) => n >= m) ?? 0;
  return { got, next: MILESTONES.find((m) => m > n) ?? null };
}

/** Heat levels 0–4, by quartiles of the busy days, so a quiet learner's good day still looks good. */
export function levels(values: number[]): number[] {
  const busy = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (!busy.length) return values.map(() => 0);
  const q = (p: number) => busy[Math.floor(p * (busy.length - 1))];
  const [a, b, c] = [q(0.25), q(0.5), q(0.75)];
  return values.map((v) => (v <= 0 ? 0 : v <= a ? 1 : v <= b ? 2 : v <= c ? 3 : 4));
}

/** How big the 田字格 squares are for a word of `n` characters, so long names still fit a card. */
export function boxSize(n: number, roomy = 56): number {
  const f = n <= 2 ? 1 : n === 3 ? 0.86 : n === 4 ? 0.72 : n <= 6 ? 0.56 : 0.46;
  // never so small the character can't be read: a long name wraps onto a second line instead
  return Math.min(roomy, Math.max(28, Math.round(roomy * f)));
}

/**
 * Words by when they last changed: Today, Yesterday, This week, then by month (with the year when it isn't this
 * one). `key` is the same for the same group on every render, for jumping to it.
 */
export function groupByWhen(list: WordRecord[], now = Date.now(), key: (w: WordRecord) => number = (w) => w.updated): { label: string; key: string; words: WordRecord[] }[] {
  const today = dayOf(now);
  const thisYear = new Date(now).getFullYear();
  const out: { label: string; key: string; words: WordRecord[] }[] = [];
  for (const w of list) {
    const t = key(w);
    const ago = today - dayOf(t);
    const d = new Date(t);
    const year = d.getFullYear() === thisYear ? {} : { year: 'numeric' as const };
    const [label, k] =
      ago <= 0
        ? ['Today', 'today']
        : ago === 1
          ? ['Yesterday', 'yesterday']
          : ago < 7
            ? ['This week', 'week']
            : [d.toLocaleDateString('en-US', { month: 'long', ...year }), `m${d.getFullYear()}-${d.getMonth()}`];
    const last = out[out.length - 1];
    if (last?.key === k) last.words.push(w);
    else out.push({ label, key: k, words: [w] });
  }
  return out;
}

/** Did the word get a stamp on this day (a `dayOf` number)? The heatmap's filter. */
export const stampedOn = (w: WordRecord, day: number) => (w.hist ?? []).some((x) => dayOf(x.t) === day);

/**
 * The one number on the cover: words you know (熟), with the next milestone as its goal. Until the first
 * known word, all your words instead, so a new notebook doesn't open on a zero.
 */
export function headline(c: Record<Filter, number>): { n: number; what: 'known' | 'words'; got: number; next: number | null } {
  const what = c.known ? 'known' : 'words';
  const n = what === 'known' ? c.known : c.all;
  return { n, what, ...milestone(n) };
}

/** Items in groups of `n`. */
export function chunks<T>(items: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

/**
 * A Reset, as the account's sync takes it: a deletion for every word and saved sentence, all at one
 * time. A deletion is a change like any other (the newer one wins, per item), so other browsers drop
 * the words on their next sync, and an older copy of a word sent later loses to it.
 */
export function resetChanges(keys: string[], t: number): { k: string; v: null; t: number }[] {
  return keys.filter((k) => /^(w|sav):/.test(k)).map((k) => ({ k, v: null, t }));
}

/** A record as the store keeps it: without what the page worked out for showing it. */
export function storedRecord(w: WordRecord): WordRecord {
  const { syl: _syl, ...rest } = w;
  return { ...rest, ctx: rest.ctx ?? [], hist: rest.hist ?? [] };
}

/** "1 word", "2,140 words". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
