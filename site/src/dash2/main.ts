// The new Dashboard (behind the `brain.dash2` switch, see gate.ts): your words as a Taiwanese exercise
// notebook, in an app of two pages: Words (/brain/dashboard) and Import & export (/brain/dashboard/import,
// with Start over; /brain/dashboard/settings, its old address, opens it too). Chinese Brain's settings live
// in the extension only (its popup and Settings page); this page follows them live. It takes over the page today's Dashboard loads
// (site/public/brain/dashboard.html) and reuses its welcome and trouble cards; signed out, the site's
// own header stays, and in the app it gives way to the app's (tabs and the account).
import { shownSentence } from '../../../src/shared/context.ts';
import { buildClaudeExport, exportCount, IMPORT_PROMPT, parseWordList, sourceName } from '../../../src/shared/export.ts';
import { playStamp } from '../../../src/shared/sounds.ts';
import { addStamp, settledHistory } from '../../../src/shared/history.ts';
import { clock } from '../../../src/shared/time.ts';
import type { SavedSentence, Status, WordRecord } from '../../../src/shared/types.ts';
import { ago, download, h, today } from '../../../src/pages/common.ts';
import { markedToNumbered, markedToZhuyin, PRON_LABEL, PRONS, zhuyinParts } from '../../../src/shared/zhuyin.ts';
import type { Pron } from '../../../src/shared/zhuyin.ts';
import { fromExtension, numbered, onPron, readingOf, readingsOn, setSiteReadings, sitePron } from '../pron.ts';
import { fixture } from './fixture.ts';
import { testHost } from './gate.ts';
import { keyName } from '../keys.ts';
import { bestStreak, boxSize, counts, dayOf, groupByWhen, headline, heat, levels, matches, milestone, plural, sorted, stampedOn, STATUSES, storedRecord, streak, type Filter, type Sort } from './model.ts';
import { accountSource, extensionHere, extensionSource, fixtureSource, type Data, type Source } from './sources.ts';

declare const token: () => string;

type Tab = 'words' | 'io';
const BASE = '/brain/dashboard';
const TABS: { t: Tab; path: string; name: string; title: string }[] = [
  { t: 'words', path: BASE, name: 'Words', title: 'Your words' },
  { t: 'io', path: `${BASE}/import`, name: 'Import & export', title: 'Import & export' },
];
const TSV = 'text/tab-separated-values;charset=utf-8';
const TEST = testHost();
/**
 * A long list is one page: every word under sticky month headings, with a rail of months to jump to (a "Jump"
 * window on phones). Tried against sticky day headings with more as you scroll, and 100 words a page (Dec 4).
 * Rows built at once; the rest follow a moment later, so the page answers at once with thousands of words.
 */
const FIRST = 120;
const BATCH = 400;

let src: Source;
let data: Data = { words: [], logs: [], saved: {} };
let tab: Tab = 'words';
let filter: Filter = 'all';
let query = '';
let sort: Sort = 'updated';
/** The heatmap's day (a `dayOf` number) the list is narrowed to, or null. */
let day: number | null = null;
/** The words on screen now, in order, and the one the keyboard is on. */
let visible: WordRecord[] = [];
let active = '';
/** Restamped here: stays in place (and in this filter) until the filter changes, so the list doesn't jump. */
const kept = new Map<string, number>();
/** Each removal in flight: it resolves to the record as stored, which Undo puts back. */
const removing = new Map<string, Promise<WordRecord | null>>();
/** The list as it was before a Reset, while this page is open: Undo puts it back. */
let beforeReset: { words: WordRecord[]; saved: Record<string, SavedSentence[]> } | null = null;
/** A milestone passed since the last visit: celebrated on this page view. */
let reached = 0;
/** The same for 熟 words, quieter: passed since the last visit, or just now on this page. */
let reachedKnown = 0;

const el = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const zh = (text: string, cls = '') => h('span', { lang: 'zh-Hant', class: cls }, text);
const STAMP = Object.fromEntries(STATUSES.map((x) => [x.s, x])) as Record<Status, (typeof STATUSES)[number]>;
const num = (x: number) => x.toLocaleString('en-US');

function pref(k: string, v?: string): string | null {
  try {
    if (v !== undefined) localStorage.setItem(k, v);
    return localStorage.getItem(k);
  } catch {
    return v ?? null;
  }
}

// ---------- Readings and the 田字格 headword ----------

/** A word's 注音 without tones or spaces, so ㄓㄨㄥㄨㄣ finds 中文 (worked out once per word). */
const zhuyinCache = new Map<string, string>();
function zhuyinOf(w: WordRecord): string {
  const key = `${w.w}|${w.p ?? ''}`;
  let z = zhuyinCache.get(key);
  if (z == null) zhuyinCache.set(key, (z = markedToZhuyin(w.p ?? '', [...w.w].length).replace(/[\sˊˇˋ˙]/g, '')));
  return z;
}

/** The reading of each character (注音 or pinyin, as chosen), or null when it doesn't pair up. */
function syllables(w: WordRecord): string[] | null {
  if (!readingsOn()) return null;
  const chars = [...w.w];
  const split = (w.p ?? '').split(/\s+/).filter(Boolean);
  const syl = w.syl?.length === chars.length ? w.syl : split.length === chars.length ? split : undefined;
  if (sitePron() === 'zhuyin') {
    const nn = syl ? syl.map(markedToNumbered) : numbered(w.p ?? '', chars.length)?.split(' ');
    const parts = nn?.map(zhuyinParts);
    return parts?.every(Boolean) ? parts.map((p) => p!.letters + p!.tone + p!.er) : null;
  }
  return syl ?? null;
}

/**
 * The headword in 田字格 squares, like a practice book, each character's reading above it. The squares
 * are inline, not flex items: hovering the word still opens the extension's card for the whole word.
 */
function headword(w: WordRecord, roomy = 56): HTMLElement {
  const chars = [...w.w];
  // Readings over each square up to four characters; a longer word gets one line above.
  const syl = chars.length <= 4 ? syllables(w) : null;
  const box = h(
    'div',
    { class: `hw${chars.length > 6 ? ' long' : ''}`, lang: 'zh-Hant' },
    syl || !reading(w) ? null : h('div', { class: 'hw-py', lang: 'en' }, reading(w)),
    h('div', { class: `hw-chars${syl ? '' : ' bare'}${sitePron() === 'zhuyin' ? ' zy' : ''}` }, ...chars.map((ch, i) => h('span', { class: 'ch', 'data-py': syl?.[i] ?? '' }, h('b', null, ch)))),
  );
  box.style.setProperty('--box', `${boxSize(chars.length, roomy)}px`);
  return box;
}

/** The word's reading as chosen (注音 or pinyin), or nothing with readings off. */
function reading(w: WordRecord): string {
  if (!readingsOn()) return '';
  return w.p ? (sitePron() === 'zhuyin' ? readingOf(w.p, [...w.w].length) : w.p) : '';
}

/** The sentence with the headword marked, however it's written there (台/臺, or as `alt`). */
function marked(text: string, word: string, alt?: string): (Node | string)[] {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[臺台]/g, '[臺台]');
  const re = new RegExp([word, alt].filter(Boolean).map((x) => esc(x!)).join('|'), 'g');
  const out: (Node | string)[] = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    out.push(text.slice(at, m.index), h('mark', null, m[0]));
    at = m.index! + m[0].length;
  }
  out.push(text.slice(at));
  return out.filter((x) => x !== '');
}

/** The three stamps, as in the card; the one set is inked. */
function stamps(w: WordRecord): HTMLElement {
  return h(
    'div',
    { class: 'stamps big', role: 'group', 'aria-label': 'Status' },
    ...STATUSES.map(({ s, zh: c, en }) => h('button', { type: 'button', class: `stamp ${s}`, 'data-stamp': s, 'aria-pressed': String(w.s === s), 'aria-label': en }, zh(c), h('span', { class: 'stamp-en' }, en))),
  );
}

// ---------- The app's header: tabs and the account ----------

/** Readings for a visitor without the extension (with it, its own Settings decide them). */
function readingsPicker(): HTMLElement {
  const now: Pron | 'off' = readingsOn() ? sitePron() : 'off';
  const opts: [Pron | 'off', string][] = [...PRONS.map((p): [Pron, string] => [p, PRON_LABEL[p]]), ['off', 'Off']];
  return h(
    'div',
    { class: 'me-readings' },
    h('p', { class: 'me-label', id: 'd2-readings' }, 'Readings'),
    h('div', { class: 'me-pron', role: 'group', 'aria-labelledby': 'd2-readings' }, ...opts.map(([v, label]) => h('button', { type: 'button', 'data-readings': v, 'aria-pressed': String(now === v) }, label))),
  );
}

/** A cog, drawn (no icon font): the extension's Settings. */
function gearIcon(): SVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute(
    'd',
    'M10.3 2.6h3.4l.5 2.5c.7.3 1.4.7 2 1.1l2.4-.8 1.7 2.9-1.9 1.7a7.6 7.6 0 0 1 0 2.3l1.9 1.7-1.7 2.9-2.4-.8c-.6.5-1.3.9-2 1.1l-.5 2.5h-3.4l-.5-2.5a7.6 7.6 0 0 1-2-1.1l-2.4.8-1.7-2.9 1.9-1.7a7.6 7.6 0 0 1 0-2.3L3.7 8.3l1.7-2.9 2.4.8c.6-.5 1.3-.9 2-1.1l.5-2.5ZM12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  );
  svg.append(path);
  return svg;
}

function appHeader(): HTMLElement {
  const tabs = h('nav', { class: 'd2-tabs', 'aria-label': 'Dashboard' }, ...TABS.map(({ t, path, name }) => h('a', { href: path, 'data-tab': t }, name)));
  const email = src.email;
  // Chinese Brain's settings are the extension's, in one place: the gear opens them there. An extension too old
  // to be asked shows none, and without the extension the account menu has the one choice this page needs.
  const gear = src.openSettings ? h('button', { type: 'button', class: 'd2-gear', 'aria-label': 'Settings', 'data-settings': '' }, gearIcon()) : null;
  let me: HTMLElement;
  if (email) {
    const out = token() ? h('button', { type: 'button', class: 'me-out' }, 'Sign out') : null;
    out?.addEventListener('click', async () => {
      (out as HTMLButtonElement).disabled = true;
      await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: '{}' }).catch(() => {});
      for (const k of ['cb-token', 'cb-email']) localStorage.removeItem(k);
      sessionStorage.removeItem('cb-dash2');
      location.href = '/brain';
    });
    me = h(
      'details',
      { class: 'd2-me' },
      h('summary', { 'aria-label': `Signed in as ${email}` }, h('span', { class: 'me-face', 'aria-hidden': 'true' }, email[0].toUpperCase())),
      h('div', { class: 'me-menu' }, h('p', { class: 'me-who' }, email), fromExtension() ? null : readingsPicker(), h('a', { href: '/account' }, 'Account'), h('a', { href: '/brain/guide' }, 'How it works'), out),
    );
    document.addEventListener('click', (e) => {
      if (!me.contains(e.target as Node)) me.removeAttribute('open');
    });
  } else me = h('a', { class: 'btn2 d2-signin', href: `/account?next=${BASE}` }, 'Sign in');
  // Signed in, the logo leads back to your words; signed out, to Chinese Brain's home page.
  const home = h('a', { class: 'd2-home', href: token() ? BASE : '/brain', ...(token() ? { 'data-tab': 'words' } : {}) }, h('img', { src: '/icon.png', alt: '' }), h('span', null, 'Chinese Brain'));
  return h('header', { class: 'd2-head' }, h('div', { class: 'd2-head-in' }, home, tabs, h('div', { class: 'd2-end' }, gear, me)));
}

function tabOf(path: string): Tab {
  const p = path.replace(/\/$/, '');
  // The old Settings page: what it had besides the extension's settings (Start over) is under Import & export now.
  if (p === `${BASE}/settings`) return 'io';
  return TABS.find((x) => x.path === p)?.t ?? 'words';
}

/** Show a tab; `push` adds it to the history (a click), else the address already says it (load, Back). */
function go(t: Tab, push = false) {
  const was = tab;
  tab = t;
  const info = TABS.find((x) => x.t === t)!;
  if (push && location.pathname !== info.path) history.pushState(null, '', info.path + location.search + (t === 'words' && filter !== 'all' ? `#${filter}` : ''));
  document.title = `${info.title} · Chinese Brain`;
  for (const a of document.querySelectorAll<HTMLElement>('.d2-tabs [data-tab]')) {
    if (a.dataset.tab === t) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  for (const x of TABS) el(`#d2-${x.t}`).hidden = x.t !== t;
  if (t !== 'words') closeSheet(true);
  if (t === 'words' && was !== 'words') render(false);
  if (t !== 'words') void renderShelf();
  if (push) scrollTo({ top: 0 });
}

// ---------- The cover: how many, and how steadily ----------

function weeksShown(): number {
  return matchMedia('(max-width: 640px)').matches ? 17 : 26;
}

const dayDate = (d: number) => new Date(d * 86_400_000 + new Date(d * 86_400_000).getTimezoneOffset() * 60_000 + 12 * 3600_000);
/** "Wed, Dec 3" (with the year when it isn't this one). */
function dayName(d: number, long = false): string {
  const t = dayDate(d);
  const today = dayOf(Date.now());
  if (d === today) return 'Today';
  if (d === today - 1) return 'Yesterday';
  return t.toLocaleDateString('en-US', { weekday: long ? 'long' : 'short', month: 'short', day: 'numeric', ...(t.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}

/** "today", "yesterday", "on Wed, Dec 3": after "stamped". */
function onDay(d: number): string {
  const name = dayName(d);
  return name === 'Today' || name === 'Yesterday' ? name.toLowerCase() : `on ${name}`;
}

/**
 * Stamps per day as a grid of weeks (Monday on top), ending today. Each day is a button: pointing at it (or
 * moving to it with the arrow keys) says its date and count under the grid; choosing it shows that day's words.
 */
function heatmap(words: WordRecord[], weeks: number): HTMLElement {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7; // Monday 0
  const days = (weeks - 1) * 7 + dow + 1;
  const values = heat(words, days);
  const lv = levels(values);
  const today = dayOf(Date.now());
  const grid = h('div', { class: 'heat', role: 'group', 'aria-label': `Stamps per day, the last ${weeks} weeks` });
  grid.style.setProperty('--weeks', String(weeks));
  const focusDay = day ?? today;
  for (let i = 0; i < weeks * 7; i++) {
    if (i >= days) {
      grid.append(h('i', { 'data-l': 'x' }));
      continue;
    }
    const d = today - (days - 1 - i);
    const n = values[i];
    grid.append(
      h('button', {
        type: 'button',
        'data-l': String(lv[i]),
        'data-day': String(d),
        'data-n': String(n),
        class: d === today ? 'today' : '',
        tabindex: d === focusDay ? '0' : '-1',
        'aria-pressed': String(day === d),
        'aria-label': `${dayName(d, true)}: ${plural(n, 'stamp')}`,
      }),
    );
  }
  return grid;
}

/** Under the grid: this week's stamps, or the day pointed at or chosen. */
function dayLine(d: number | null): (Node | string)[] {
  if (d == null) {
    const week = heat(data.words, ((new Date().getDay() + 6) % 7) + 1).reduce((a, b) => a + b, 0);
    return [h('b', null, num(week)), week === 1 ? ' stamp this week' : ' stamps this week'];
  }
  const n = heat(data.words, dayOf(Date.now()) - d + 1)[0];
  return [h('span', { class: 'day-name' }, dayName(d)), ' · ', h('b', null, num(n)), n === 1 ? ' stamp' : ' stamps'];
}
function showDay(d: number | null) {
  el('#d2-dayline')?.replaceChildren(...dayLine(d));
}

function renderCover() {
  const c = counts(data.words);
  const cover = el('#d2-cover');
  if (!data.words.length) return cover.replaceChildren();
  const run = streak(data.words);
  const best = bestStreak(data.words);
  const todayN = heat(data.words, 1)[0];
  // One number, one goal: the words you know (or, before the first, all of them) and the next milestone.
  const top = headline(c);
  const passed = top.what === 'known' ? reachedKnown : reached;
  const unit = top.what === 'known' ? (top.n === 1 ? ' word known' : ' words known') : top.n === 1 ? ' word' : ' words';
  const goal = top.next
    ? h(
        'div',
        { class: 'mile' },
        h('div', { class: 'mile-bar', role: 'progressbar', 'aria-valuemin': String(top.got), 'aria-valuemax': String(top.next), 'aria-valuenow': String(top.n), 'aria-label': `Next: ${num(top.next)}` }, h('i', { style: `width:${Math.max(3, Math.round(((top.n - top.got) / (top.next - top.got)) * 100))}%` })),
        h('p', null, h('b', null, num(top.next - top.n)), ` more to ${num(top.next)}`),
      )
    : null;
  const hit = passed ? h('p', { class: 'mile-hit', id: 'd2-mile' }, h('span', { class: 'mile-seal', 'aria-hidden': 'true' }, num(passed)), h('span', null, h('b', null, 'New milestone'), top.next ? ` · next: ${num(top.next)}` : '')) : null;
  // The streak: a red seal with the count, inked once today has a stamp.
  const seal = h('span', { class: `run-seal${todayN ? ' inked' : ''}`, id: 'd2-run' }, h('b', null, String(run)));
  const yours = `Your best: ${num(best)}`;
  const runLine = run
    ? h('div', { class: 'run' }, seal, h('div', null, h('p', { class: 'run-big' }, run === 1 ? 'day in a row' : 'days in a row'), h('p', { class: 'run-sub' }, todayN ? (best > run ? yours : best > 1 ? 'Your best yet' : 'Stamp tomorrow to keep it going') : 'Stamp a word today to keep it')))
    : h('div', { class: 'run' }, seal, h('div', null, h('p', { class: 'run-big' }, 'Start a run'), h('p', { class: 'run-sub' }, best > 1 ? `Stamp a word today. ${yours}` : 'Stamp a word today')));
  cover.replaceChildren(
    h('div', { class: 'tally' }, h('p', { class: 'tally-big' }, h('b', null, num(top.n)), unit), hit ?? goal),
    h('div', { class: 'pulse' }, heatmap(data.words, weeksShown()), h('div', { class: 'pulse-foot' }, runLine, h('p', { class: 'week', id: 'd2-dayline' }, ...dayLine(day)))),
  );
}

// ---------- The bar: which words ----------

function renderBar() {
  const c = counts(data.words);
  el('#d2-filter').replaceChildren(
    ...[{ s: 'all' as const, zh: '', en: 'All' }, ...STATUSES].map(({ s, zh: ch, en }) =>
      h('button', { type: 'button', class: `seg ${s}`, 'data-f': s, 'aria-pressed': String(filter === s), 'aria-label': `${en}: ${num(c[s])}` }, ch ? zh(ch, 'seal') : null, h('span', { class: 'seg-en' }, en), h('span', { class: 'seg-n' }, num(c[s]))),
    ),
  );
  // A day chosen on the heatmap: said in the bar, with the way back to every day.
  el('#d2-day').replaceChildren(...(day == null ? [] : [h('button', { type: 'button', class: 'daychip', 'data-clear-day': '', 'aria-label': `Words stamped ${onDay(day)}. Show every day` }, h('span', null, dayName(day)), h('span', { class: 'x', 'aria-hidden': 'true' }, '×'))]));
}

// ---------- The list ----------

function computeVisible(): WordRecord[] {
  const list = data.words.filter((w) => (filter === 'all' || w.s === filter || kept.has(w.w)) && (day == null || stampedOn(w, day)) && matches(w, query, zhuyinOf));
  return sorted(list, sort, kept);
}

/** Bumped on every render: rows still being added for an older one stop. */
let building = 0;
/** Rows waiting to be added (the rest of a long list), in order, and where each goes. */
let pending: { into: HTMLElement; w: WordRecord }[] = [];

/** Add the waiting rows now (before a jump, or the keyboard reaching the end). */
function buildAll() {
  for (const { into, w } of pending) into.append(row(w));
  pending = [];
  roving();
}

function buildSoon(run: number) {
  setTimeout(() => {
    if (run !== building || !pending.length) return;
    for (const { into, w } of pending.splice(0, BATCH)) into.append(row(w));
    roving();
    buildSoon(run);
  }, 16);
}

const whenKey = (w: WordRecord) => kept.get(w.w) ?? (sort === 'added' ? w.added : w.updated);

function render(keepFocus = true) {
  const had = keepFocus && document.activeElement?.closest?.('#d2-list') ? active : '';
  const run = ++building;
  pending = [];
  renderCover();
  renderBar();
  visible = computeVisible();
  const list = el('#d2-list');
  el('#d2-bar').hidden = !data.words.length;
  const rail = el('#d2-rail');
  rail.replaceChildren();
  if (!data.words.length) list.replaceChildren(emptyNotebook());
  else if (!visible.length) list.replaceChildren(emptyFilter());
  else {
    const grouped = sort === 'updated' || sort === 'added';
    const groups = grouped ? groupByWhen(visible, Date.now(), whenKey) : [{ label: '', key: 'all', words: visible }];
    let built = 0;
    list.replaceChildren(
      ...groups.map((g) => {
        const into = h('div', { class: 'rows', role: 'list' });
        for (const w of g.words) {
          if (built++ < FIRST) into.append(row(w));
          else pending.push({ into, w });
        }
        const head = g.label
          ? h('h3', { class: 'ghead', id: `d2-g-${g.key}` }, h('span', { class: 'eyebrow' }, g.label), h('span', { class: 'gcount' }, num(g.words.length)), h('button', { type: 'button', class: 'ghead-jump', 'data-jumps': '' }, 'Jump', chevron()))
          : null;
        return h('section', { class: 'group', 'data-key': g.key, ...(g.label ? { 'aria-labelledby': `d2-g-${g.key}` } : {}) }, head, into);
      }),
    );
    if (pending.length) buildSoon(run);
    // The months to jump to, beside a long list.
    if (grouped && groups.length > 2 && visible.length > 40)
      rail.replaceChildren(h('p', { class: 'eyebrow' }, 'Jump to'), ...groups.map((g) => h('a', { href: `#d2-g-${g.key}`, 'data-jump': g.key }, h('span', null, g.label), h('span', { class: 'gcount' }, num(g.words.length)))));
    watchGroups();
  }
  if (!visible.some((w) => w.w === active)) active = visible[0]?.w ?? '';
  roving();
  if (had) itemEl(active)?.focus({ preventScroll: true });
}

/** The rail follows the scroll: the month under the bar is the one marked. */
let groupWatch: IntersectionObserver | undefined;
function watchGroups() {
  groupWatch?.disconnect();
  const rail = el('#d2-rail');
  if (!rail.childElementCount) return;
  const seen = new Map<string, boolean>();
  groupWatch = new IntersectionObserver(
    (es) => {
      for (const e of es) seen.set((e.target as HTMLElement).dataset.key!, e.isIntersecting);
      const first = [...document.querySelectorAll<HTMLElement>('#d2-list .group')].find((g) => seen.get(g.dataset.key!));
      for (const a of rail.querySelectorAll<HTMLElement>('[data-jump]')) a.toggleAttribute('aria-current', a.dataset.jump === first?.dataset.key);
    },
    { rootMargin: '-120px 0px -40% 0px' },
  );
  for (const g of document.querySelectorAll('#d2-list .group')) groupWatch.observe(g);
}

function chevron(): SVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M3 4.5l3 3 3-3');
  svg.append(p);
  return svg;
}

/** Phones (no room for the rail): the same months in a small window, from any heading. */
function openJumps() {
  const d = el<HTMLDialogElement>('#d2-jump');
  const now = el('#d2-rail').querySelector<HTMLElement>('[aria-current]')?.dataset.jump;
  const items = [...el('#d2-rail').querySelectorAll<HTMLElement>('[data-jump]')].map((a) =>
    h('button', { type: 'button', 'data-jump': a.dataset.jump!, ...(a.dataset.jump === now ? { 'aria-current': 'true' } : {}) }, ...[...a.children].map((c) => c.cloneNode(true))),
  );
  d.replaceChildren(h('div', { class: 'dlg' }, h('h2', null, 'Jump to'), h('div', { class: 'jumps' }, ...items)));
  d.showModal();
  d.querySelector<HTMLElement>('[aria-current]')?.focus();
}

/** Move to a group: every row built first, so it's where it will stay. */
function jump(key: string) {
  buildAll();
  const g = document.querySelector<HTMLElement>(`#d2-list .group[data-key="${CSS.escape(key)}"]`);
  if (!g) return;
  g.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const first = g.querySelector<HTMLElement>('[data-w]');
  if (first) {
    active = first.dataset.w!;
    roving();
    first.focus({ preventScroll: true });
  }
}

/** One word changed in place: its row redrawn where it is, the cover and the counts with it. */
function redrawWord(w: WordRecord) {
  renderCover();
  renderBar();
  const it = itemEl(w.w);
  if (!it) return render();
  const focused = it.contains(document.activeElement);
  const fresh = row(w);
  fresh.tabIndex = it.tabIndex;
  it.replaceWith(fresh);
  if (focused) fresh.focus({ preventScroll: true });
}

function setDay(d: number | null) {
  day = d;
  kept.clear();
  render(false);
  // The day's words out of sight (a phone, mostly): brought up under the bar.
  const list = el('#d2-list');
  if (d != null && list.getBoundingClientRect().top > innerHeight - 120)
    scrollTo({ top: scrollY + list.getBoundingClientRect().top - el('#d2-bar').offsetHeight - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function itemEl(word: string): HTMLElement | null {
  return word ? document.querySelector<HTMLElement>(`#d2-list [data-w="${CSS.escape(word)}"]`) : null;
}
function roving() {
  for (const it of document.querySelectorAll<HTMLElement>('#d2-list [data-w]')) it.tabIndex = it.dataset.w === active ? 0 : -1;
}

function sourceLink(c: { url: string; t?: number; src: 'yt' | 'nf' | 'web'; title?: string }): HTMLElement {
  const line = c.src !== 'web' && c.t != null;
  // YouTube takes t=83s, Netflix t=83 (seconds)
  const at = c.src === 'nf' ? `t=${Math.floor(c.t ?? 0)}` : `t=${c.t}s`;
  return h('a', { class: 'src', href: line ? `${c.url}${c.url.includes('?') ? '&' : '?'}${at}` : c.url, target: '_blank', rel: 'noopener' }, line ? `▶ ${clock(c.t!)}` : sourceName(c.url), c.title ? h('span', { class: 'src-title' }, c.title) : null);
}

/** One word: the characters, the reading and meaning, and its stamp (a tap moves it on: 新 → 學 → 熟). */
function row(w: WordRecord): HTMLElement {
  return h(
    'article',
    { class: `row ${w.s}`, 'data-w': w.w, role: 'listitem', 'aria-label': `${w.w}, ${STAMP[w.s].en}` },
    h('span', { class: `row-zh${[...w.w].length > 6 ? ' long' : ''}`, lang: 'zh-Hant' }, w.w),
    h('span', { class: 'row-txt' }, h('span', { class: 'row-py' }, reading(w)), w.g ? h('span', { class: 'row-gl' }, w.g) : h('span', { class: 'row-gl none' }, 'No meaning saved')),
    h('button', { type: 'button', class: `pill ${w.s}`, 'data-cycle': '', tabindex: '-1', 'aria-label': `${STAMP[w.s].en}: change` }, zh(STAMP[w.s].zh, 'pill-zh'), h('span', { class: 'pill-en' }, STAMP[w.s].en)),
  );
}

const ENCOURAGE: Record<Filter, string> = {
  fresh: 'No fresh words. Stamp 新 on a word you meet and it lands here.',
  learning: 'Nothing in learning. Stamp 學 on a word you want to study.',
  known: 'No known words yet. Stamp 熟, or import a list.',
  all: 'No words yet.',
};

function emptyFilter(): HTMLElement {
  if (day != null && !query) {
    const b = h('button', { type: 'button', class: 'btn2', 'data-clear-day': '' }, 'Show every day');
    return h('div', { class: 'empty' }, h('p', null, `No ${filter === 'all' ? '' : `${STAMP[filter as Status].en.toLowerCase()} `}words stamped ${onDay(day)}.`), b);
  }
  if (!query) return h('div', { class: 'empty' }, h('p', null, ENCOURAGE[filter]));
  const elsewhere = data.words.filter((w) => matches(w, query, zhuyinOf)).length;
  const p = h('div', { class: 'empty' }, h('p', null, `Nothing ${filter === 'all' ? '' : `${STAMP[filter as Status].en.toLowerCase()} `}matches “${query}”.`));
  if (elsewhere && filter !== 'all') {
    const b = h('button', { type: 'button', class: 'btn2' }, elsewhere === 1 ? 'Show the 1 in All' : `Show all ${elsewhere}`);
    b.addEventListener('click', () => setFilter('all'));
    p.append(b);
  }
  return p;
}

/** Nothing stamped yet: a blank notebook page and the two ways to fill it. */
function emptyNotebook(): HTMLElement {
  const blank = h('div', { class: 'blank', 'aria-hidden': 'true' }, ...Array.from({ length: 8 }, () => h('i', null)));
  const imp = h('a', { class: 'btn2 primary', href: `${BASE}/import`, 'data-tab': 'io' }, 'Import a list');
  const guide = h('a', { class: 'btn2', href: '/brain/guide' }, 'How it works');
  const how = matchMedia('(pointer: coarse)').matches
    ? h('p', null, 'On a computer, hover any Chinese word and stamp 新, 學 or 熟 on its card. It lands here.')
    : h('p', null, 'Hover any Chinese word, or select a phrase and tap ', h('kbd', null, keyName('alt')), '. Stamp 新, 學 or 熟 on its card and it lands here.');
  return h('div', { class: 'empty first' }, blank, h('h2', null, 'An empty notebook'), how, h('div', { class: 'acts' }, imp, guide));
}

// ---------- Changing words ----------

function failed(e: unknown) {
  toast(e instanceof Error ? e.message : 'That didn’t save. Try again.');
  void load();
}

async function setStatus(w: WordRecord, s: Status) {
  if (w.s === s) return;
  const runBefore = streak(data.words);
  const firstToday = !heat(data.words, 1)[0];
  const before = headline(counts(data.words));
  if (!kept.has(w.w)) kept.set(w.w, w.updated);
  if (src.sounds) playStamp(s);
  w.s = s;
  w.updated = Date.now();
  w.hist = addStamp(w.hist ?? [], w.updated, s);
  active = w.w;
  redrawWord(w);
  if (sheetWord === w.w) renderSheet(w);
  for (const b of document.querySelectorAll(`[data-w="${CSS.escape(w.w)}"] .pill, .sheet .stamp.${s}`)) b.classList.add('press');
  // The day's first stamp lands in today's square, and the run grows.
  el('#d2-cover .heat .today')?.classList.add('press');
  if (firstToday) el('#d2-run')?.classList.add('press');
  // Stamping 熟 here can pass a milestone of words known: it lands on the cover, and is remembered.
  const after = headline(counts(data.words));
  if (after.what === 'known' && after.got > (before.what === 'known' ? before.got : 0)) {
    reachedKnown = after.got;
    pref('cb-dash-mile-known', String(after.got));
    renderCover();
    el('#d2-mile .mile-seal')?.classList.add('press');
  }
  const runNow = streak(data.words);
  if (firstToday && runNow > 1 && runNow > runBefore) toast(runNow >= bestStreak(data.words) && runNow > 2 ? `${runNow} days in a row. Your best yet.` : `${runNow} days in a row.`);
  await src.setStatus(w, s).catch(failed);
}

async function remove(w: WordRecord) {
  if (src.sounds) playStamp(null);
  const at = visible.findIndex((x) => x.w === w.w);
  data.words = data.words.filter((x) => x.w !== w.w);
  active = visible[at + 1]?.w ?? visible[at - 1]?.w ?? '';
  render();
  closeSheet();
  itemEl(active)?.focus();
  const done = (async () => {
    const stored = await src.stored(w.w);
    await src.setStatus(w, null);
    return stored;
  })();
  removing.set(w.w, done);
  toast(h('span', null, 'Removed ', zh(w.w)), 'Undo', () => restore(w));
  await done.catch(failed);
}

/** Undo a removal: the whole record comes back as it was stored (sentences and history too). */
async function restore(w: WordRecord) {
  data.words = [...data.words, w];
  active = w.w;
  render();
  itemEl(w.w)?.focus();
  const stored = (await removing.get(w.w)?.catch(() => null)) ?? storedRecord(w);
  removing.delete(w.w);
  await src.restore(stored).catch(failed);
}

function setFilter(f: Filter) {
  filter = f;
  kept.clear();
  history.replaceState(null, '', `${location.pathname}${location.search}${f === 'all' ? '' : `#${f}`}`);
  render(false);
}

// ---------- One word: a small window in the middle ----------

let sheetWord = '';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function openSheet(w: WordRecord) {
  sheetWord = w.w;
  renderSheet(w);
  const d = el<HTMLDialogElement>('#d2-sheet');
  d.classList.remove('closing');
  if (!d.open) d.showModal();
  el<HTMLElement>('.sheet-close', d).focus();
}
/** Close it, eased out (Esc, the backdrop, ×); `now` skips the easing (leaving the tab). */
function closeSheet(now = false) {
  const d = el<HTMLDialogElement>('#d2-sheet');
  if (!d?.open || d.classList.contains('closing')) return;
  if (now || calm()) return d.close();
  d.classList.add('closing');
  setTimeout(() => {
    if (!d.classList.contains('closing')) return;
    d.classList.remove('closing');
    d.close();
  }, 160);
}

function renderSheet(w: WordRecord) {
  const d = el<HTMLDialogElement>('#d2-sheet');
  const saved = data.saved[w.w] ?? [];
  const when = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  d.replaceChildren(
    h(
      'div',
      { class: 'sheet-in' },
      h('div', { class: 'sheet-top' }, h('button', { type: 'button', class: 'sheet-close', 'aria-label': 'Close' }, '×')),
      h('div', { class: 'sheet-hw' }, headword(w, 72)),
      h('p', { class: `sheet-gl${w.g ? '' : ' none'}`, id: 'd2-sheet-gl' }, w.g || 'No meaning saved'),
      stamps(w),
      w.ctx?.length ? h('section', null, h('h3', { class: 'eyebrow' }, 'Met in'), h('ul', { class: 'mets' }, ...w.ctx.map((c) => h('li', null, h('p', { lang: 'zh-Hant' }, ...marked(c.text, w.w, c.q)), sourceLink(c))))) : null,
      saved.length ? h('section', null, h('h3', { class: 'eyebrow' }, 'Saved for a card'), h('ul', { class: 'mets' }, ...saved.map((s) => h('li', null, h('p', { lang: 'zh-Hant' }, s.zh), s.en ? h('p', { class: 'en' }, s.en) : null)))) : null,
      w.hist?.length
        ? h('section', null, h('h3', { class: 'eyebrow' }, 'History'), h('ol', { class: 'hist' }, ...settledHistory(w.hist).reverse().map((x) => h('li', { class: x.s }, zh(STAMP[x.s]?.zh ?? '?', 'seal'), h('span', null, `${STAMP[x.s]?.en ?? x.s} · ${when(x.t)}`)))))
        : null,
      h('p', { class: 'facts' }, w.looks ? `Looked up ${plural(w.looks, 'time')} · ` : '', `Added ${when(w.added)}`),
      h('button', { type: 'button', class: 'btn2 danger', 'data-remove': '' }, 'Remove from list'),
    ),
  );
  d.setAttribute('aria-label', w.w);
  d.setAttribute('aria-describedby', 'd2-sheet-gl');
}

// ---------- Toast ----------

let toastTimer: ReturnType<typeof setTimeout> | undefined;
function toast(msg: string | HTMLElement, action?: string, fn?: () => void, ms = 6000) {
  const t = el('#d2-toast');
  const b = action ? h('button', { type: 'button' }, action) : null;
  b?.addEventListener('click', () => {
    t.classList.remove('on');
    fn?.();
  });
  t.replaceChildren(h('span', null, msg), ...(b ? [b] : []));
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

// ---------- Import & export, Start over ----------

const phone = () => matchMedia('(pointer: coarse)').matches;

async function renderShelf() {
  const whole = src.kind === 'account';
  el('#d2-exportNew').textContent = whole ? 'Download' : 'Download new';
  el('#d2-exportAll').hidden = whole;
  const info = el('#d2-exportInfo');
  const empty = !data.words.length;
  if (empty) info.textContent = 'Nothing to export yet.';
  else if (whole) info.textContent = 'Your whole list as one small file (TSV), for a spreadsheet, Anki or an AI tutor.';
  else {
    const since = await src.mark();
    const k = exportCount(data.words, data.logs, since, data.saved);
    const waiting = k ? `${plural(k, 'word')} to send` : 'Nothing new to send';
    info.textContent = since ? `Last export ${ago(since)}. ${waiting}.` : `${waiting}.`;
  }
  for (const b of el('#d2-export').querySelectorAll('button')) (b as HTMLButtonElement).disabled = empty;
  const can = !!src.importList;
  el('#d2-import').classList.toggle('off', !can);
  el<HTMLTextAreaElement>('#d2-importText').disabled = !can;
  el<HTMLButtonElement>('#d2-importGo').disabled = !can;
  el<HTMLButtonElement>('#d2-copyPrompt').disabled = !can;
  el('#d2-importFile').closest('label')!.toggleAttribute('data-off', !can);
  el('#d2-importNeeds').hidden = can;
  el('#d2-importNeeds').textContent = phone() ? 'Import from a computer.' : 'Importing needs Chinese Brain in this browser.';
  el('#d2-resetInfo').textContent = empty ? (beforeReset ? 'Your list was reset.' : 'Your list is empty.') : `Delete all ${plural(data.words.length, 'word')} and their saved sentences.`;
  el('#d2-reset').hidden = empty;
  el('#d2-undoReset').hidden = !beforeReset;
}

async function exportNew(deliver: (text: string) => Promise<unknown> | unknown) {
  const at = Date.now();
  data = await src.load();
  const since = src.kind === 'account' ? 0 : await src.mark();
  await deliver(buildClaudeExport(data.words, data.logs, since, data.saved));
  await src.mark(at);
  void renderShelf();
}

/** The whole list as a file the import reads back (word, K/L/F, date…, with sentences). */
async function backup(): Promise<string> {
  data = await src.load();
  const name = `chinese-brain-all-${today()}.tsv`;
  download(name, buildClaudeExport(data.words, data.logs, 0, data.saved), TSV);
  return name;
}

/** Two steps, and a copy offered before either: deleting is everywhere the list syncs. */
function openReset() {
  const d = el<HTMLDialogElement>('#d2-reset-dlg');
  const count = data.words.length;
  const where =
    src.kind === 'account'
      ? h('span', null, 'from your account (', h('b', null, src.email), '), on every device it syncs with')
      : src.email
        ? h('span', null, 'from this browser and your account (', h('b', null, src.email), '), on every device it syncs with')
        : h('span', null, 'from this browser');
  const step1 = () => {
    const keep = h('button', { type: 'button', class: 'btn2' }, 'Download a copy');
    const note = h('p', { class: 'kept', role: 'status' });
    keep.addEventListener('click', async () => {
      const name = await backup();
      note.textContent = `Saved ${name}. Import it any time to get the list back.`;
      keep.textContent = 'Downloaded';
    });
    const goOn = h('button', { type: 'button', class: 'btn2 primary' }, 'Continue');
    goOn.addEventListener('click', step2);
    d.replaceChildren(
      h(
        'form',
        { method: 'dialog', class: 'dlg' },
        h('h2', null, 'Reset your word list?'),
        h('p', null, `All ${plural(count, 'word')} and their saved sentences will be deleted `, where, '.'),
        h('div', { class: 'keep' }, h('p', null, h('b', null, 'Keep a copy first?'), ' It’s one file you can import again.'), keep, note),
        h('div', { class: 'acts' }, h('button', { class: 'btn2', value: 'cancel' }, 'Cancel'), goOn),
      ),
    );
    goOn.focus();
  };
  const step2 = () => {
    const del = h('button', { type: 'button', class: 'btn2 danger solid' }, `Delete ${plural(count, 'word')}`);
    del.addEventListener('click', () => void run());
    const no = h('button', { class: 'btn2', value: 'cancel' }, 'Keep my list');
    d.replaceChildren(h('form', { method: 'dialog', class: 'dlg' }, h('h2', null, `Delete ${plural(count, 'word')}?`), h('p', null, 'Once you leave this page, there’s no getting them back without a copy.'), h('div', { class: 'acts' }, no, del)));
    no.focus();
  };
  const run = async () => {
    const bar = h('i', null);
    const msg = h('p', { role: 'status' }, 'Deleting…');
    d.replaceChildren(h('div', { class: 'dlg' }, h('h2', null, 'Resetting'), h('div', { class: 'progress' }, bar), msg));
    d.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
    const before = { words: data.words.map(storedRecord), saved: { ...data.saved } };
    try {
      await src.reset((done, of) => {
        bar.style.width = `${of ? Math.round((done / of) * 100) : 100}%`;
        msg.textContent = `Deleting… ${num(done)} of ${num(of)}`;
      });
    } catch (e) {
      d.close();
      return failed(e);
    }
    beforeReset = before;
    d.close();
    kept.clear();
    await load();
    toast('Word list reset.', 'Undo', undoReset, 12_000);
  };
  step1();
  d.showModal();
}

async function undoReset() {
  const was = beforeReset;
  if (!was) return;
  beforeReset = null;
  toast('Putting your list back…', undefined, undefined, 20_000);
  try {
    await src.restoreAll(was.words, was.saved);
    await load();
    toast(`${plural(was.words.length, 'word')} back.`);
  } catch (e) {
    beforeReset = was;
    failed(e);
  }
}

// ---------- Page ----------

async function load() {
  data = await src.load();
  render();
  void renderShelf();
}

/** The milestone passed since the last visit, if any (the first visit only notes where you are). */
function checkMilestone() {
  const passed = (key: string, n: number) => {
    const { got } = milestone(n);
    const seen = pref(key);
    if (seen == null || got > Number(seen)) pref(key, String(got));
    return seen != null && got > Number(seen) ? got : 0;
  };
  reached = passed('cb-dash-mile', data.words.length);
  reachedKnown = passed('cb-dash-mile-known', counts(data.words).known);
}

/** The page's two panes, built once. */
function frame(): HTMLElement {
  const sortSel = h(
    'select',
    { id: 'd2-sort', 'aria-label': 'Sort' },
    ...(
      [
        ['updated', 'Last changed'],
        ['added', 'Last added'],
        ['looks', 'Most looked up'],
        ['stroke', 'Shortest'],
      ] as [Sort, string][]
    ).map(([v, l]) => h('option', { value: v }, l)),
  );
  const file = h('input', { type: 'file', id: 'd2-importFile', accept: '.txt,.tsv,.csv' });
  return h(
    'div',
    { class: 'd2', id: 'd2' },
    h(
      'div',
      { id: 'd2-words', class: 'pane' },
      h('h1', { class: 'sr' }, 'Your words'),
      h('section', { class: 'cover', id: 'd2-cover' }),
      h(
        'div',
        { class: 'bar', id: 'd2-bar' },
        h('div', { class: 'segs', id: 'd2-filter', role: 'group', 'aria-label': 'Show' }),
        h('div', { id: 'd2-day', class: 'dayslot' }),
        h('div', { class: 'find' }, h('input', { type: 'search', id: 'd2-q', placeholder: 'Search', 'aria-label': 'Search words, readings or meanings', autocomplete: 'off', spellcheck: 'false' })),
        sortSel,
      ),
      h('div', { class: 'listwrap' }, h('div', { id: 'd2-list', class: 'listing', 'aria-live': 'off' }), h('nav', { id: 'd2-rail', class: 'rail', 'aria-label': 'Jump to' })),
    ),
    h(
      'div',
      { id: 'd2-io', class: 'pane shelf', hidden: '' },
      h('h1', { class: 'pane-h' }, 'Import & export'),
      h(
        'section',
        { class: 'shelf-tile', id: 'd2-import' },
        h('h2', null, 'Import'),
        h('p', null, 'If you have an existing word list, ask your AI to convert it into the following format. Your list can be anything: a spreadsheet, photo, Anki deck, etc. Paste it here when you’re done.'),
        h('p', { class: 'needs', id: 'd2-importNeeds' }),
        h('div', { class: 'format' }, h('pre', { lang: 'zh-Hant' }, '臺北,K\n捷運,L\n夜市,F'), h('p', { class: 'format-key' }, h('b', null, 'K'), ' known · ', h('b', null, 'L'), ' learning · ', h('b', null, 'F'), ' fresh'), h('button', { type: 'button', class: 'btn2', id: 'd2-copyPrompt' }, 'Copy for your AI')),
        h('textarea', { id: 'd2-importText', rows: '4', placeholder: 'Paste it here', 'aria-label': 'Your word list', lang: 'zh-Hant' }),
        h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 primary', id: 'd2-importGo' }, 'Import'), h('label', { class: 'btn2 file' }, 'Choose file', file), h('span', { class: 'ok', id: 'd2-importOk', role: 'status' })),
      ),
      h(
        'section',
        { class: 'shelf-tile', id: 'd2-export' },
        h('h2', null, 'Export'),
        h('p', { id: 'd2-exportInfo' }),
        h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 primary', id: 'd2-exportNew' }, 'Download new'), h('button', { type: 'button', class: 'btn2', id: 'd2-copyNew' }, 'Copy'), h('button', { type: 'button', class: 'btn2 quiet', id: 'd2-exportAll' }, 'Everything')),
      ),
      h(
        'section',
        { class: 'shelf-tile reset' },
        h('h2', null, 'Start over'),
        h('p', { id: 'd2-resetInfo' }),
        h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 danger', id: 'd2-reset' }, 'Reset word list'), h('button', { type: 'button', class: 'btn2', id: 'd2-undoReset', hidden: '' }, 'Undo reset')),
      ),
    ),
  );
}

/** Staging only: the made-up lists. */
function picker(): HTMLElement {
  const q = new URLSearchParams(location.search);
  const fx = h(
    'select',
    { 'aria-label': 'Data' },
    ...['', 'none', 'one', 'typical', 'chris', 'worst', 'big', 'signedout'].map((f) => {
      const o = h('option', { value: f }, f || 'real data') as HTMLOptionElement;
      o.selected = (q.get('fixture') ?? '') === f;
      return o;
    }),
  );
  fx.addEventListener('change', () => {
    const v = (fx as HTMLSelectElement).value;
    if (v) q.set('fixture', v);
    else q.delete('fixture');
    location.search = q.toString();
  });
  return h('div', { class: 'picker' }, h('span', null, 'Staging'), fx);
}

function wordOf(target: EventTarget | null): WordRecord | undefined {
  const it = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-w]');
  return it ? data.words.find((w) => w.w === it.dataset.w) : undefined;
}

/** Move the keyboard's place down or up the list. */
function moveBy(key: string) {
  if (key === 'End') buildAll();
  let items = [...document.querySelectorAll<HTMLElement>('#d2-list [data-w]')];
  const i = Math.max(0, items.findIndex((x) => x.dataset.w === active));
  let j = key === 'Home' ? 0 : key === 'End' ? items.length - 1 : key === 'ArrowUp' || key === 'k' ? i - 1 : i + 1;
  if (j >= items.length - 1 && pending.length) {
    buildAll();
    items = [...document.querySelectorAll<HTMLElement>('#d2-list [data-w]')];
  }
  j = Math.min(items.length - 1, Math.max(0, j));
  active = items[j]?.dataset.w ?? active;
  roving();
  itemEl(active)?.focus();
  itemEl(active)?.scrollIntoView({ block: 'nearest' });
}

const next = (s: Status): Status => (s === 'fresh' ? 'learning' : s === 'learning' ? 'known' : 'fresh');

function wire() {
  // Tabs: real addresses, without reloading.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-tab]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    a.closest('details')?.removeAttribute('open');
    go(a.dataset.tab as Tab, true);
  });
  addEventListener('popstate', () => {
    const f = location.hash.slice(1);
    if (['fresh', 'learning', 'known'].includes(f) && filter !== f) setFilter(f as Filter);
    go(tabOf(location.pathname));
  });
  const d2 = el('#d2');
  d2.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const f = t.closest<HTMLElement>('[data-f]');
    if (f) return setFilter(f.dataset.f as Filter);
    const cell = t.closest<HTMLElement>('.heat [data-day]');
    if (cell) {
      const d = Number(cell.dataset.day);
      setDay(day === d ? null : d);
      el<HTMLElement>(`.heat [data-day="${d}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (t.closest('[data-clear-day]')) {
      setDay(null);
      return el<HTMLElement>('.heat [tabindex="0"]')?.focus({ preventScroll: true });
    }
    if (t.closest('[data-jumps]')) return openJumps();
    const j = t.closest<HTMLAnchorElement>('[data-jump]');
    if (j) {
      e.preventDefault();
      return jump(j.dataset.jump!);
    }
    const w = wordOf(t);
    if (!w) return;
    active = w.w;
    roving();
    if (t.closest('[data-cycle]')) return void setStatus(w, next(w.s));
    if (t.closest('a, button')) return;
    openSheet(w);
  });
  // The heatmap: pointing at a day (or moving to it with the arrows) says it under the grid.
  const cover = el('#d2-cover');
  const dayAt = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>('.heat [data-day]');
  cover.addEventListener('pointerover', (e) => {
    const c = dayAt(e.target);
    if (c) showDay(Number(c.dataset.day));
  });
  cover.addEventListener('pointerout', (e) => {
    if (dayAt(e.target) && !dayAt(e.relatedTarget)) showDay(day);
  });
  cover.addEventListener('focusin', (e) => {
    const c = dayAt(e.target);
    if (c) showDay(Number(c.dataset.day));
  });
  cover.addEventListener('focusout', (e) => {
    if (!dayAt(e.relatedTarget)) showDay(day);
  });
  cover.addEventListener('keydown', (e) => {
    const c = dayAt(e.target);
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (!c || !step) return;
    e.preventDefault();
    const to = el<HTMLElement>(`.heat [data-day="${Number(c.dataset.day) + step}"]`);
    if (!to) return;
    c.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });
  // The header: the extension's Settings, or (without it) the readings.
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-settings]')) return void src.openSettings?.().catch(() => toast('Open Settings from Chinese Brain’s menu in the toolbar.'));
    const r = t.closest<HTMLElement>('[data-readings]');
    if (r) {
      setSiteReadings(r.dataset.readings as Pron | 'off');
      for (const b of document.querySelectorAll<HTMLElement>('[data-readings]')) b.setAttribute('aria-pressed', String(b === r));
    }
  });
  const q = el<HTMLInputElement>('#d2-q');
  q.addEventListener('input', () => {
    query = q.value;
    render(false);
  });
  el<HTMLSelectElement>('#d2-sort').addEventListener('change', (e) => {
    sort = (e.target as HTMLSelectElement).value as Sort;
    render(false);
  });
  // Keys (not shown on the page): / search, arrows move, 1 2 3 stamp, Enter opens, Delete removes.
  document.addEventListener('keydown', (e) => {
    if (tab !== 'words' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement;
    const typing = t.closest('input, textarea, select, [contenteditable]');
    if (document.querySelector('dialog[open]:not(#d2-sheet)')) return;
    const sheet = el<HTMLDialogElement>('#d2-sheet').open;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      closeSheet();
      q.focus();
      q.select();
      return;
    }
    if (typing) {
      if (t === q && (e.key === 'ArrowDown' || e.key === 'Enter') && visible.length) {
        e.preventDefault();
        active = visible[0].w;
        roving();
        itemEl(active)?.focus();
      } else if (t === q && e.key === 'Escape' && q.value) {
        q.value = '';
        query = '';
        render(false);
      }
      return;
    }
    // Esc lets go of the day chosen on the heatmap.
    if (e.key === 'Escape' && !sheet && day != null) {
      setDay(null);
      return;
    }
    // Left and Right: the next filter (All · Fresh · Learning · Known); the heatmap's days take them first.
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !sheet && !e.defaultPrevented && !e.shiftKey) {
      const order: Filter[] = ['all', ...STATUSES.map((x) => x.s)];
      const to = order[(order.indexOf(filter) + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length];
      e.preventDefault();
      const inBar = !!t.closest('#d2-filter');
      const inList = !!t.closest('#d2-list');
      setFilter(to);
      if (inBar) document.querySelector<HTMLElement>(`#d2-filter [data-f="${to}"]`)?.focus();
      else if (inList && visible.length) {
        // still on a row, so Up and Down go on working
        if (!visible.some((x) => x.w === active)) active = visible[0].w;
        roving();
        itemEl(active)?.focus({ preventScroll: true });
      }
      return;
    }
    const w = sheet ? data.words.find((x) => x.w === sheetWord) : t.closest('#d2-list [data-w]') ? wordOf(t) : undefined;
    if (!w) return;
    const k = ['1', '2', '3'].indexOf(e.key);
    if (k >= 0) {
      e.preventDefault();
      return void setStatus(w, STATUSES[k].s);
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      return void remove(w);
    }
    if (sheet) return;
    if ((e.key === 'Enter' || e.key === ' ') && !t.closest('button, a')) {
      e.preventDefault();
      return openSheet(w);
    }
    if (/^(ArrowUp|ArrowDown|Home|End|j|k)$/.test(e.key)) {
      e.preventDefault();
      moveBy(e.key);
    }
  });
  // The sheet: close on its button, its backdrop or Esc; the focus goes back to the word.
  const sheet = el<HTMLDialogElement>('#d2-sheet');
  sheet.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === sheet || t.closest('.sheet-close')) return closeSheet();
    const w = data.words.find((x) => x.w === sheetWord);
    if (!w) return;
    const st = t.closest<HTMLElement>('[data-stamp]');
    if (st) return void setStatus(w, st.dataset.stamp as Status);
    if (t.closest('[data-remove]')) return void remove(w);
  });
  const jumps = el<HTMLDialogElement>('#d2-jump');
  jumps.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-jump]');
    if (t === jumps || b) jumps.close();
    if (b) jump(b.dataset.jump!);
  });
  // Headings stick right under the bar, however tall it wraps.
  const bar = el('#d2-bar');
  new ResizeObserver(() => d2.style.setProperty('--bar-h', `${bar.offsetHeight}px`)).observe(bar);
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet();
  });
  // Tab and Shift+Tab go round inside the window.
  sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const all = [...sheet.querySelectorAll<HTMLElement>('button, a[href]')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent);
    const [first, last] = [all[0], all[all.length - 1]];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  });
  sheet.addEventListener('close', () => {
    sheetWord = '';
    itemEl(active)?.focus({ preventScroll: true });
  });
  onPron(() => {
    render();
    void renderShelf();
    const w = data.words.find((x) => x.w === sheetWord);
    if (w) renderSheet(w);
  });
  let weeks = weeksShown();
  addEventListener('resize', () => {
    if (tab === 'words' && weeks !== weeksShown()) renderCover();
    weeks = weeksShown();
  });
  // Export.
  el('#d2-exportNew').addEventListener('click', () => exportNew((text) => download(`chinese-brain-${today()}.tsv`, text, TSV)));
  el('#d2-copyNew').addEventListener('click', () =>
    exportNew(async (text) => {
      await navigator.clipboard.writeText(text);
      toast('Copied.');
    }),
  );
  el('#d2-exportAll').addEventListener('click', () => void backup());
  // Import.
  el('#d2-copyPrompt').addEventListener('click', async () => {
    await navigator.clipboard.writeText(IMPORT_PROMPT);
    toast('Copied. Paste it into your AI with your list.');
  });
  el('#d2-importFile').addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) el<HTMLTextAreaElement>('#d2-importText').value = await f.text();
  });
  el('#d2-importGo').addEventListener('click', async () => {
    const box = el<HTMLTextAreaElement>('#d2-importText');
    const ok = el('#d2-importOk');
    const items = parseWordList(box.value);
    if (!items.length) return void (ok.textContent = box.value.trim() ? 'No Chinese words in it.' : 'Paste your list first.');
    ok.textContent = 'Importing…';
    try {
      const k = await src.importList!(items);
      // Whoever gave you this list already has it: the next "Download new" starts from here.
      if (!(await src.mark())) await src.mark(Date.now());
      ok.textContent = `${plural(k, 'word')} added or updated.`;
      box.value = '';
      await load();
    } catch (e) {
      ok.textContent = e instanceof Error ? e.message : 'That didn’t import. Try again.';
    }
  });
  // Reset.
  el('#d2-reset').addEventListener('click', openReset);
  el('#d2-undoReset').addEventListener('click', () => void undoReset());
  // Words stamped in another tab since: show them when you come back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !kept.size && !removing.size && !document.querySelector('dialog[open]')) void load().catch(() => {});
  });
}

/** Which list to show: a made-up one (staging), the extension's, the account's, or none. */
async function pickSource(): Promise<Source | 'signedout'> {
  const q = new URLSearchParams(location.search);
  const fx = TEST ? q.get('fixture') : null;
  if (fx === 'signedout') return 'signedout';
  if (fx) {
    const d = fixture(fx);
    if (d) return fixtureSource(d, q.get('as') === 'account' ? { email: 'someone.with.a.really.long.address@example.com', importable: false } : {});
  }
  if (await extensionHere()) return extensionSource();
  if (token()) return accountSource();
  return 'signedout';
}

async function start() {
  const main = document.querySelector('main')!;
  main.className = 'd2-main';
  document.body.classList.add('d2-page');
  // The old Dashboard's "Export & import" link, and its address: that's a page of its own now.
  // The same for the old Settings page (Start over is there now).
  if (location.hash === '#export' || location.hash === '#import' || location.pathname.replace(/\/$/, '') === `${BASE}/settings`) history.replaceState(null, '', `${BASE}/import${location.search}`);
  let picked: Source | 'signedout';
  try {
    picked = await pickSource();
  } catch (e) {
    if ((e as { code?: string }).code === 'signed_out') {
      localStorage.removeItem('cb-token');
      return location.replace(`/account?next=${BASE}`);
    }
    el('#loading').hidden = true;
    el('#troubleMsg').textContent = e instanceof Error ? e.message : 'Something went wrong. Try again in a moment.';
    el('#trouble').hidden = false;
    return;
  }
  el('#loading').hidden = true;
  if (TEST) document.body.append(picker());
  if (picked === 'signedout') {
    el('#welcome').hidden = false;
    return;
  }
  src = picked;
  // In the app now: its own header (tabs, the account) instead of the site's.
  document.querySelector('body > header')?.replaceWith(appHeader());
  document.body.classList.add('d2-app');
  const f = location.hash.slice(1);
  if (['fresh', 'learning', 'known'].includes(f)) filter = f as Filter;
  main.append(frame(), h('dialog', { id: 'd2-sheet', class: 'sheet' }), h('dialog', { id: 'd2-reset-dlg', class: 'modal' }), h('dialog', { id: 'd2-jump', class: 'modal', 'aria-label': 'Jump to' }), h('div', { id: 'd2-toast', class: 'toast', role: 'status', 'aria-live': 'polite' }));
  wire();
  data = await src.load();
  checkMilestone();
  render(false);
  go(tabOf(location.pathname));
  void renderShelf();
}

void start();
