// The new Dashboard (behind the `brain.dash2` switch, see gate.ts): your words as a Taiwanese exercise
// notebook. It takes over the page today's Dashboard loads (site/public/brain/dashboard.html) and reuses
// its welcome and trouble cards. Three looks (a, b, c) share everything but how the list is drawn; on
// staging a picker flips between them.
import { shownSentence } from '../../../src/shared/context.ts';
import { buildClaudeExport, exportCount, IMPORT_PROMPT, parseWordList, sourceName } from '../../../src/shared/export.ts';
import { playStamp } from '../../../src/shared/sounds.ts';
import { clock } from '../../../src/shared/time.ts';
import type { SavedSentence, Status, WordRecord } from '../../../src/shared/types.ts';
import { ago, download, h, today } from '../../../src/pages/common.ts';
import { markedToNumbered, markedToZhuyin, PRON_LABEL, PRONS, zhuyinParts } from '../../../src/shared/zhuyin.ts';
import { fromExtension, numbered, onPron, readingOf, setSitePron, sitePron } from '../pron.ts';
import { fixture } from './fixture.ts';
import { testHost } from './gate.ts';
import { boxSize, counts, groupByWhen, heat, levels, matches, plural, sorted, STATUSES, storedRecord, streak, type Filter, type Sort } from './model.ts';
import { accountSource, extensionHere, extensionSource, fixtureSource, type Data, type Source } from './sources.ts';

declare const token: () => string;

type Dir = 'a' | 'b' | 'c';
const DIRS: { d: Dir; name: string }[] = [
  { d: 'a', name: '作文簿 Notebook' },
  { d: 'b', name: 'Board' },
  { d: 'c', name: 'Ledger' },
];
const FIRST = 60;
const MORE = 120;
const TSV = 'text/tab-separated-values;charset=utf-8';
const TEST = testHost();

let src: Source;
let data: Data = { words: [], logs: [], saved: {} };
let filter: Filter = 'fresh';
let query = '';
let sort: Sort = 'updated';
let dir: Dir = 'a';
let shown = FIRST;
/** The words on screen now, in order, and the one the keyboard is on. */
let visible: WordRecord[] = [];
let active = '';
/** Restamped here: stays in place (and in this filter) until the filter changes, so the list doesn't jump. */
const kept = new Map<string, number>();
/** Each removal in flight: it resolves to the record as stored, which Undo puts back. */
const removing = new Map<string, Promise<WordRecord | null>>();
/** The list as it was before a Reset, while this page is open: Undo puts it back. */
let beforeReset: { words: WordRecord[]; saved: Record<string, SavedSentence[]> } | null = null;

const el = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const zh = (text: string, cls = '') => h('span', { lang: 'zh-Hant', class: cls }, text);
const STAMP = Object.fromEntries(STATUSES.map((x) => [x.s, x])) as Record<Status, (typeof STATUSES)[number]>;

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
  const chars = [...w.w];
  const split = (w.p ?? '').split(/\s+/).filter(Boolean);
  let syl = w.syl?.length === chars.length ? w.syl : split.length === chars.length ? split : undefined;
  if (sitePron() === 'zhuyin') {
    const n = syl ? syl.map(markedToNumbered) : numbered(w.p ?? '', chars.length)?.split(' ');
    const parts = n?.map(zhuyinParts);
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
    syl || !w.p ? null : h('div', { class: 'hw-py', lang: 'en' }, sitePron() === 'zhuyin' ? readingOf(w.p, chars.length) : w.p),
    h('div', { class: `hw-chars${syl ? '' : ' bare'}${sitePron() === 'zhuyin' ? ' zy' : ''}` }, ...chars.map((ch, i) => h('span', { class: 'ch', 'data-py': syl?.[i] ?? '' }, h('b', null, ch)))),
  );
  box.style.setProperty('--box', `${boxSize(chars.length, roomy)}px`);
  return box;
}

function reading(w: WordRecord): string {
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

/** The three stamps; the one set is inked and tilted, as in the card. Mouse only: the keyboard has 1 2 3. */
function stamps(w: WordRecord, big = false): HTMLElement {
  return h(
    'div',
    { class: `stamps${big ? ' big' : ''}`, role: 'group', 'aria-label': 'Status' },
    ...STATUSES.map(({ s, zh: c, en }) => {
      const b = h('button', { type: 'button', class: `stamp ${s}`, 'data-stamp': s, 'aria-pressed': String(w.s === s), ...(big ? {} : { tabindex: '-1' }), 'aria-label': en }, zh(c), big ? h('span', { class: 'stamp-en' }, en) : null);
      return b;
    }),
  );
}

// ---------- The cover: how many, and how steadily ----------

function weeksShown(): number {
  return matchMedia('(max-width: 640px)').matches ? 17 : 26;
}

/** Stamps per day as a grid of weeks (Monday on top), ending today. */
function heatmap(words: WordRecord[], weeks: number, status?: Status): HTMLElement {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7; // Monday 0
  const days = (weeks - 1) * 7 + dow + 1;
  const list = status ? words.map((w) => ({ ...w, hist: w.hist.filter((x) => x.s === status) })) : words;
  const values = heat(list, days);
  const lv = levels(values);
  const total = values.reduce((a, b) => a + b, 0);
  const grid = h('div', { class: `heat${status ? ` ${status}` : ''}`, role: 'img', 'aria-label': `${plural(total, 'stamp')} in the last ${weeks} weeks` });
  grid.style.setProperty('--weeks', String(weeks));
  for (let i = 0; i < weeks * 7; i++) grid.append(h('i', { 'data-l': i < days ? String(lv[i]) : 'x' }));
  return grid;
}

function renderCover() {
  const c = counts(data.words);
  const cover = el('#d2-cover');
  const seals = h(
    'div',
    { class: 'tally-seals' },
    ...STATUSES.map(({ s, zh: ch, en }) => {
      const b = h('button', { type: 'button', class: `tally-seal ${s}`, 'data-f': s, 'aria-pressed': String(filter === s) }, zh(ch, 'seal'), h('span', { class: 'tally-n' }, c[s].toLocaleString('en-US')), h('span', { class: 'tally-en' }, en));
      return b;
    }),
  );
  const run = streak(data.words);
  const week = heat(data.words, ((new Date().getDay() + 6) % 7) + 1).reduce((a, b) => a + b, 0);
  const where = src.kind === 'account' ? `Account · ${src.email}` : src.email ? `This browser · synced` : 'This browser';
  const pulse =
    dir === 'b'
      ? h(
          'div',
          { class: 'boards' },
          ...STATUSES.map(({ s, zh: ch, en }) =>
            h('button', { type: 'button', class: `board ${s}`, 'data-f': s, 'aria-pressed': String(filter === s) }, h('span', { class: 'board-top' }, zh(ch, 'seal'), h('span', { class: 'board-en' }, en), h('b', { class: 'board-n' }, c[s].toLocaleString('en-US'))), heatmap(data.words, 12, s)),
          ),
        )
      : h(
          'div',
          { class: 'pulse' },
          heatmap(data.words, dir === 'c' ? 12 : weeksShown()),
          h('p', { class: 'pulse-line' }, run > 1 ? h('span', { class: 'streak' }, h('b', null, String(run)), ' days in a row') : null, h('span', null, h('b', null, week.toLocaleString('en-US')), week === 1 ? ' stamp this week' : ' stamps this week')),
        );
  cover.replaceChildren(
    h('div', { class: 'tally' }, h('p', { class: 'where' }, where), h('p', { class: 'tally-big' }, h('b', null, c.all.toLocaleString('en-US')), c.all === 1 ? ' word' : ' words'), dir === 'b' ? null : seals),
    ...(data.words.length ? [pulse] : []),
  );
}

// ---------- The bar: which words ----------

function renderBar() {
  const c = counts(data.words);
  el('#d2-filter').replaceChildren(
    ...[...STATUSES, { s: 'all' as const, zh: '', en: 'All' }].map(({ s, zh: ch, en }) =>
      h('button', { type: 'button', class: `seg ${s}`, 'data-f': s, 'aria-pressed': String(filter === s) }, ch ? zh(ch, 'seal') : null, h('span', { class: 'seg-en' }, en), h('span', { class: 'seg-n' }, c[s].toLocaleString('en-US'))),
    ),
  );
  const pron = el('#d2-pron');
  pron.hidden = fromExtension();
  pron.replaceChildren(...PRONS.map((p) => h('button', { type: 'button', 'data-pron': p, 'aria-pressed': String(p === sitePron()) }, PRON_LABEL[p])));
}

// ---------- The list ----------

function computeVisible(): WordRecord[] {
  const list = data.words.filter((w) => (filter === 'all' || w.s === filter || kept.has(w.w)) && matches(w, query, zhuyinOf));
  return sorted(list, sort, kept);
}

function render(keepFocus = true) {
  const had = keepFocus && document.activeElement?.closest?.('#d2-list') ? active : '';
  renderCover();
  renderBar();
  visible = computeVisible();
  const list = el('#d2-list');
  list.dataset.dir = dir;
  el('#d2-bar').hidden = !data.words.length;
  const page = visible.slice(0, shown);
  if (!data.words.length) list.replaceChildren(emptyNotebook());
  else if (!visible.length) list.replaceChildren(emptyFilter());
  else if (dir === 'a') list.replaceChildren(h('div', { class: 'grid', role: 'list' }, ...page.map(cardA)));
  else if (dir === 'b') list.replaceChildren(...groupByWhen(page, Date.now(), (w) => kept.get(w.w) ?? (sort === 'added' ? w.added : w.updated)).map((g) => h('section', { class: 'group' }, h('h3', { class: 'eyebrow' }, g.label), h('div', { class: 'rows', role: 'list' }, ...g.words.map(rowB)))));
  else list.replaceChildren(tableC(page));
  const total = visible.length;
  el('#d2-more').textContent = total > shown ? `${shown.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}` : '';
  el('#d2-sentinel').hidden = total <= shown;
  if (!visible.some((w) => w.w === active)) active = visible[0]?.w ?? '';
  roving();
  if (had) itemEl(active)?.focus({ preventScroll: true });
}

function itemEl(word: string): HTMLElement | null {
  return word ? document.querySelector<HTMLElement>(`#d2-list [data-w="${CSS.escape(word)}"]`) : null;
}
function roving() {
  for (const it of document.querySelectorAll<HTMLElement>('#d2-list [data-w]')) it.tabIndex = it.dataset.w === active ? 0 : -1;
}

/** Where you met it: the sentence (your edit of it, else the first with the word), and a link back. */
function metLine(w: WordRecord, max = 40): HTMLElement | null {
  const s = shownSentence(w.ctx ?? [], w.w, data.saved[w.w], max);
  if (!s) return null;
  return h('p', { class: 'met', lang: 'zh-Hant' }, ...marked(s.text.split(' — ')[0], w.w, s.c.q));
}
function sourceLink(c: { url: string; t?: number; src: 'yt' | 'nf' | 'web'; title?: string }, long = false): HTMLElement {
  const line = c.src !== 'web' && c.t != null;
  // YouTube takes t=83s, Netflix t=83 (seconds)
  const at = c.src === 'nf' ? `t=${Math.floor(c.t ?? 0)}` : `t=${c.t}s`;
  return h('a', { class: 'src', href: line ? `${c.url}${c.url.includes('?') ? '&' : '?'}${at}` : c.url, target: '_blank', rel: 'noopener' }, line ? `▶ ${clock(c.t!)}` : sourceName(c.url), long && c.title ? h('span', { class: 'src-title' }, c.title) : null);
}

/** Look A: a notebook page of word boxes. */
function cardA(w: WordRecord): HTMLElement {
  return h(
    'article',
    { class: `box ${w.s}`, 'data-w': w.w, role: 'listitem', 'aria-label': `${w.w}, ${STAMP[w.s].en}` },
    headword(w, 56),
    w.g ? h('p', { class: 'gl' }, w.g) : h('p', { class: 'gl none' }, 'No meaning saved'),
    h('div', { class: 'box-foot' }, stamps(w), h('span', { class: 'when' }, ago(w.updated))),
  );
}

/** Look B: rows grouped by day, a pill for the status. */
function rowB(w: WordRecord): HTMLElement {
  return h(
    'article',
    { class: `row ${w.s}`, 'data-w': w.w, role: 'listitem', 'aria-label': `${w.w}, ${STAMP[w.s].en}` },
    h('span', { class: 'row-zh', lang: 'zh-Hant' }, w.w),
    h('span', { class: 'row-txt' }, h('span', { class: 'row-py' }, reading(w)), w.g ? h('span', { class: 'row-gl' }, w.g) : h('span', { class: 'row-gl none' }, 'No meaning saved')),
    h('button', { type: 'button', class: `pill ${w.s}`, 'data-cycle': '', tabindex: '-1', 'aria-label': `${STAMP[w.s].en}: change` }, zh(STAMP[w.s].zh), h('span', null, STAMP[w.s].en)),
  );
}

/** Look C: a ledger, every column sortable. */
function tableC(page: WordRecord[]): HTMLElement {
  const col = (label: string, s?: Sort, cls = '') =>
    h('th', { class: cls, scope: 'col', ...(s ? { 'aria-sort': sort === s ? (s === 'stroke' ? 'ascending' : 'descending') : 'none' } : {}) }, s ? h('button', { type: 'button', 'data-sort': s }, label) : label);
  return h(
    'table',
    { class: 'ledger' },
    h('thead', null, h('tr', null, col('Word', 'stroke'), col('Meaning', undefined, 'c-gl'), col('Status', 'updated'), col('Looked up', 'looks', 'c-n'), col('Added', 'added', 'c-d'))),
    h(
      'tbody',
      null,
      ...page.map((w) =>
        h(
          'tr',
          { class: w.s, 'data-w': w.w, 'aria-label': `${w.w}, ${STAMP[w.s].en}` },
          h('td', { class: 'c-w' }, headword(w, 34)),
          h('td', { class: 'c-gl' }, w.g ? h('span', null, w.g) : h('span', { class: 'none' }, '—'), metLine(w, 28)),
          h('td', { class: 'c-s' }, stamps(w)),
          h('td', { class: 'c-n' }, w.looks ? String(w.looks) : ''),
          h('td', { class: 'c-d' }, new Date(w.added).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
        ),
      ),
    ),
  );
}

const ENCOURAGE: Record<Filter, string> = {
  fresh: 'No fresh words. Stamp 新 on a word you meet and it lands here.',
  learning: 'Nothing in learning. Stamp 學 on a word you want to study.',
  known: 'No known words yet. Stamp 熟, or import a list.',
  all: 'No words yet.',
};

function emptyFilter(): HTMLElement {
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
  const imp = h('a', { class: 'btn2 primary', href: '#d2-import' }, 'Import a list');
  const guide = h('a', { class: 'btn2', href: '/brain/guide' }, 'How it works');
  return h('div', { class: 'empty first' }, blank, h('h2', null, 'An empty notebook'), h('p', null, 'Stamp 新, 學 or 熟 on any word’s card and it lands here.'), h('div', { class: 'acts' }, imp, guide));
}

// ---------- Changing words ----------

function failed(e: unknown) {
  toast(e instanceof Error ? e.message : 'That didn’t save. Try again.');
  void load();
}

async function setStatus(w: WordRecord, s: Status) {
  if (w.s === s) return;
  if (!kept.has(w.w)) kept.set(w.w, w.updated);
  if (src.sounds) playStamp(s);
  w.s = s;
  w.updated = Date.now();
  w.hist = [...(w.hist ?? []), { t: w.updated, s }];
  active = w.w;
  render();
  if (sheetWord === w.w) renderSheet(w);
  for (const b of document.querySelectorAll(`[data-w="${CSS.escape(w.w)}"] .stamp.${s}, .sheet .stamp.${s}, [data-w="${CSS.escape(w.w)}"] .pill`)) b.classList.add('press');
  await src.setStatus(w, s).catch(failed);
  void renderShelf();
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
  void renderShelf();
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
  shown = FIRST;
  history.replaceState(null, '', `${location.search}#${f}`);
  render(false);
}

// ---------- The detail sheet ----------

let sheetWord = '';

function openSheet(w: WordRecord) {
  sheetWord = w.w;
  renderSheet(w);
  const d = el<HTMLDialogElement>('#d2-sheet');
  if (!d.open) d.showModal();
  el<HTMLElement>('.sheet-close', d).focus();
}
function closeSheet() {
  const d = el<HTMLDialogElement>('#d2-sheet');
  if (d.open) d.close();
}

function renderSheet(w: WordRecord) {
  const d = el<HTMLDialogElement>('#d2-sheet');
  const saved = data.saved[w.w] ?? [];
  const when = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  const rm = h('button', { type: 'button', class: 'btn2 danger', 'data-remove': '' }, 'Remove from list');
  d.replaceChildren(
    h(
      'div',
      { class: 'sheet-in' },
      h('div', { class: 'sheet-top' }, h('button', { type: 'button', class: 'sheet-close', 'aria-label': 'Close' }, '×')),
      h('div', { class: 'sheet-hw' }, headword(w, 72)),
      // the reading once: over the squares when it pairs up with them, else on its own line
      w.p && !([...w.w].length <= 4 && syllables(w)) ? h('p', { class: 'sheet-py' }, reading(w)) : null,
      h('p', { class: `sheet-gl${w.g ? '' : ' none'}`, id: 'd2-sheet-title' }, w.g || 'No meaning saved'),
      stamps(w, true),
      w.ctx?.length
        ? h(
            'section',
            null,
            h('h3', { class: 'eyebrow' }, 'Met in'),
            h('ul', { class: 'mets' }, ...w.ctx.map((c) => h('li', null, h('p', { lang: 'zh-Hant' }, ...marked(c.text, w.w, c.q)), sourceLink(c, true)))),
          )
        : null,
      saved.length ? h('section', null, h('h3', { class: 'eyebrow' }, 'Saved for a card'), h('ul', { class: 'mets' }, ...saved.map((s) => h('li', null, h('p', { lang: 'zh-Hant' }, s.zh), s.en ? h('p', { class: 'en' }, s.en) : null)))) : null,
      w.hist?.length
        ? h(
            'section',
            null,
            h('h3', { class: 'eyebrow' }, 'History'),
            h('ol', { class: 'hist' }, ...[...w.hist].reverse().map((x) => h('li', { class: x.s }, zh(STAMP[x.s]?.zh ?? '?', 'seal'), h('span', null, `${STAMP[x.s]?.en ?? x.s} · ${when(x.t)}`)))),
          )
        : null,
      h('p', { class: 'facts' }, w.looks ? `Looked up ${plural(w.looks, 'time')} · ` : '', `Added ${when(w.added)}`),
      rm,
    ),
  );
  d.setAttribute('aria-labelledby', 'd2-sheet-title');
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

// ---------- Export, import, reset ----------

async function renderShelf() {
  const whole = src.kind === 'account';
  el('#d2-exportNew').textContent = whole ? 'Download' : 'Download new';
  el('#d2-exportAll').hidden = whole;
  const info = el('#d2-exportInfo');
  if (whole) info.textContent = 'Your whole list as a small file (TSV), for a spreadsheet, Anki or an AI tutor.';
  else {
    const since = await src.mark();
    const n = exportCount(data.words, data.logs, since, data.saved);
    const waiting = n ? `${plural(n, 'word')} to send` : 'Nothing new to send';
    info.textContent = since ? `Last export ${ago(since)}. ${waiting}.` : `${waiting}.`;
  }
  const can = !!src.importList;
  el<HTMLTextAreaElement>('#d2-importText').disabled = !can;
  el<HTMLButtonElement>('#d2-importGo').disabled = !can;
  el('#d2-importFile').closest('label')!.toggleAttribute('data-off', !can);
  el('#d2-importNeeds').hidden = can;
  // An empty list: only the import is worth showing (and Undo, right after a reset).
  const empty = !data.words.length;
  el('#d2-export').hidden = empty;
  el('#d2-reset').hidden = empty;
  el('#d2-reset').closest<HTMLElement>('.shelf-tile')!.hidden = empty && !beforeReset;
  el('#d2-shelf').classList.toggle('solo', empty && !beforeReset);
  el('#d2-undoReset').hidden = !beforeReset;
}

async function exportNew(deliver: (text: string) => Promise<unknown> | unknown) {
  const at = Date.now();
  data = await src.load();
  const since = src.kind === 'account' ? 0 : await src.mark();
  await deliver(buildClaudeExport(data.words, data.logs, since, data.saved));
  await src.mark(at);
  render();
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
  const n = data.words.length;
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
      note.textContent = `Saved ${name}. Import it here any time to get the list back.`;
      keep.textContent = 'Downloaded';
    });
    const go = h('button', { type: 'button', class: 'btn2 primary' }, 'Continue');
    go.addEventListener('click', step2);
    d.replaceChildren(
      h(
        'form',
        { method: 'dialog', class: 'dlg' },
        h('h2', null, 'Reset your word list?'),
        h('p', null, `All ${plural(n, 'word')} and their saved sentences will be deleted `, where, '.'),
        h('div', { class: 'keep' }, h('p', null, h('b', null, 'Keep a copy first?'), ' It’s one file you can import again.'), keep, note),
        h('div', { class: 'acts' }, h('button', { class: 'btn2', value: 'cancel' }, 'Cancel'), go),
      ),
    );
    go.focus();
  };
  const step2 = () => {
    const del = h('button', { type: 'button', class: 'btn2 danger solid' }, `Delete ${plural(n, 'word')}`);
    del.addEventListener('click', () => void run());
    const no = h('button', { class: 'btn2', value: 'cancel' }, 'Keep my list');
    d.replaceChildren(h('form', { method: 'dialog', class: 'dlg' }, h('h2', null, `Delete ${plural(n, 'word')}?`), h('p', null, 'Once you leave this page, there’s no getting them back without a copy.'), h('div', { class: 'acts' }, no, del)));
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
        msg.textContent = `Deleting… ${done.toLocaleString('en-US')} of ${of.toLocaleString('en-US')}`;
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

function keyIcon(): SVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', 'M3.5 6.5h17v11h-17zM7 10h.01M10.5 10h.01M14 10h.01M17.5 10h.01M8 14h8');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

/** The page's frame, built once. */
function frame(): HTMLElement {
  const sortSel = h(
    'select',
    { id: 'd2-sort', 'aria-label': 'Sort' },
    ...(
      [
        ['updated', 'Recently changed'],
        ['added', 'Recently added'],
        ['looks', 'Most looked up'],
        ['stroke', 'Shortest first'],
      ] as [Sort, string][]
    ).map(([v, l]) => h('option', { value: v }, l)),
  );
  const keys = h(
    'div',
    { id: 'd2-keys', class: 'keys', popover: '' },
    h('h3', { class: 'eyebrow' }, 'Keys'),
    h('dl', null, ...([['/', 'Search'], ['↑ ↓ ← →', 'Move'], ['1 2 3', 'Stamp 新 學 熟'], ['Enter', 'Open'], ['Delete', 'Remove'], ['Esc', 'Close']] as [string, string][]).flatMap(([k, v]) => [h('dt', null, h('kbd', null, k)), h('dd', null, v)])),
  );
  return h(
    'div',
    { class: 'd2', id: 'd2' },
    h('section', { class: 'cover', id: 'd2-cover' }),
    h(
      'div',
      { class: 'bar', id: 'd2-bar' },
      h('div', { class: 'segs', id: 'd2-filter', role: 'group', 'aria-label': 'Show' }),
      h('div', { class: 'find' }, h('input', { type: 'search', id: 'd2-q', placeholder: 'Search', 'aria-label': 'Search words, readings or meanings', autocomplete: 'off', spellcheck: 'false' }), h('kbd', { class: 'slash', 'aria-hidden': 'true' }, '/')),
      sortSel,
      h('div', { class: 'pron', id: 'd2-pron', role: 'group', 'aria-label': 'Readings' }),
      h('button', { type: 'button', class: 'keys-btn', popovertarget: 'd2-keys', 'aria-label': 'Keyboard keys' }, keyIcon()),
      keys,
    ),
    h('div', { id: 'd2-list', class: 'listing', 'aria-live': 'off' }),
    h('div', { class: 'morebar' }, h('span', { id: 'd2-more' }), h('div', { id: 'd2-sentinel', class: 'sentinel' })),
    shelf(),
  );
}

function shelf(): HTMLElement {
  const file = h('input', { type: 'file', id: 'd2-importFile', accept: '.txt,.tsv,.csv' });
  return h(
    'section',
    { class: 'shelf', id: 'd2-shelf', 'aria-label': 'Your list' },
    h(
      'div',
      { class: 'shelf-tile', id: 'd2-export' },
      h('h2', null, 'Export'),
      h('p', { id: 'd2-exportInfo' }),
      h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 primary', id: 'd2-exportNew' }, 'Download new'), h('button', { type: 'button', class: 'btn2', id: 'd2-copyNew' }, 'Copy'), h('button', { type: 'button', class: 'btn2 quiet', id: 'd2-exportAll' }, 'Everything')),
    ),
    h(
      'div',
      { class: 'shelf-tile wide', id: 'd2-import' },
      h('h2', null, 'Import'),
      h('p', null, 'If you have an existing word list, ask your AI to convert it into the following format. Your list can be anything: a spreadsheet, photo, Anki deck, etc. Paste it here when you’re done.'),
      h('div', { class: 'format' }, h('pre', { lang: 'zh-Hant' }, '臺北,K\n捷運,L\n夜市,F'), h('p', { class: 'format-key' }, h('b', null, 'K'), ' known · ', h('b', null, 'L'), ' learning · ', h('b', null, 'F'), ' fresh'), h('button', { type: 'button', class: 'btn2', id: 'd2-copyPrompt' }, 'Copy for your AI')),
      h('textarea', { id: 'd2-importText', rows: '4', placeholder: 'Paste it here', 'aria-label': 'Your word list', lang: 'zh-Hant' }),
      h('p', { class: 'needs', id: 'd2-importNeeds' }, 'Importing needs Chinese Brain in this browser.'),
      h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 primary', id: 'd2-importGo' }, 'Import'), h('label', { class: 'btn2 file' }, 'Choose file', file), h('span', { class: 'ok', id: 'd2-importOk', role: 'status' })),
    ),
    h(
      'div',
      { class: 'shelf-tile reset' },
      h('h2', null, 'Start over'),
      h('p', null, 'Delete every word and saved sentence.'),
      h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn2 danger', id: 'd2-reset' }, 'Reset word list'), h('button', { type: 'button', class: 'btn2', id: 'd2-undoReset', hidden: '' }, 'Undo reset')),
    ),
  );
}

/** Staging only: flip between the looks and the made-up lists. */
function picker(): HTMLElement {
  const q = new URLSearchParams(location.search);
  const fx = h(
    'select',
    { 'aria-label': 'Data' },
    ...['', 'none', 'one', 'typical', 'worst', 'big', 'signedout'].map((f) => {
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
  const box = h('div', { class: 'picker', role: 'group', 'aria-label': 'Look' }, ...DIRS.map(({ d, name }) => h('button', { type: 'button', 'data-dir': d, 'aria-pressed': String(dir === d) }, h('b', null, d.toUpperCase()), h('span', { class: 'pk-name' }, name))), fx);
  box.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-dir]');
    if (!b) return;
    dir = b.dataset.dir as Dir;
    pref('cb-dash-dir', dir);
    document.body.dataset.dir = dir;
    for (const x of box.querySelectorAll('[data-dir]')) x.setAttribute('aria-pressed', String(x === b));
    render(false);
  });
  return box;
}

function wordOf(target: EventTarget | null): WordRecord | undefined {
  const it = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-w]');
  return it ? data.words.find((w) => w.w === it.dataset.w) : undefined;
}

/** Move the keyboard's place: by one, or by a row in the grid. */
function move(key: string) {
  const items = [...document.querySelectorAll<HTMLElement>('#d2-list [data-w]')];
  const i = Math.max(0, items.findIndex((x) => x.dataset.w === active));
  let j = i;
  const grid = dir === 'a';
  if (key === 'ArrowRight' || (!grid && key === 'ArrowDown') || key === 'j') j = i + 1;
  else if (key === 'ArrowLeft' || (!grid && key === 'ArrowUp') || key === 'k') j = i - 1;
  else if (key === 'Home') j = 0;
  else if (key === 'End') j = items.length - 1;
  else if (grid) {
    const cols = Math.max(1, items.filter((x) => x.offsetTop === items[0].offsetTop).length);
    j = i + (key === 'ArrowDown' ? cols : -cols);
  }
  j = Math.min(items.length - 1, Math.max(0, j));
  if (j >= items.length - 1 && visible.length > shown) {
    shown += MORE;
    render();
  }
  active = items[j]?.dataset.w ?? active;
  roving();
  itemEl(active)?.focus();
  itemEl(active)?.scrollIntoView({ block: 'nearest' });
}

function wire() {
  const d2 = el('#d2');
  // Filters (the bar, the cover's seals and boards).
  d2.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const f = t.closest<HTMLElement>('[data-f]');
    if (f) return setFilter(f.dataset.f as Filter);
    const p = t.closest<HTMLElement>('[data-pron]');
    if (p) return setSitePron(p.dataset.pron as 'zhuyin' | 'pinyin');
    const so = t.closest<HTMLElement>('[data-sort]');
    if (so) {
      sort = so.dataset.sort as Sort;
      el<HTMLSelectElement>('#d2-sort').value = sort;
      shown = FIRST;
      return render(false);
    }
    const w = wordOf(t);
    if (!w) return;
    active = w.w;
    roving();
    const st = t.closest<HTMLElement>('[data-stamp]');
    if (st) return void setStatus(w, st.dataset.stamp as Status);
    if (t.closest('[data-cycle]')) return void setStatus(w, w.s === 'fresh' ? 'learning' : w.s === 'learning' ? 'known' : 'fresh');
    if (t.closest('a, button')) return;
    openSheet(w);
  });
  const q = el<HTMLInputElement>('#d2-q');
  q.addEventListener('input', () => {
    query = q.value;
    shown = FIRST;
    render(false);
  });
  el<HTMLSelectElement>('#d2-sort').addEventListener('change', (e) => {
    sort = (e.target as HTMLSelectElement).value as Sort;
    shown = FIRST;
    render(false);
  });
  // More as you scroll.
  new IntersectionObserver(
    (es) => {
      if (es.some((x) => x.isIntersecting) && visible.length > shown) {
        shown += MORE;
        render();
      }
    },
    { rootMargin: '600px' },
  ).observe(el('#d2-sentinel'));
  // Keys.
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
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
    const w = sheet ? data.words.find((x) => x.w === sheetWord) : t.closest('#d2-list [data-w]') ? wordOf(t) : undefined;
    if (!w) return;
    const n = ['1', '2', '3'].indexOf(e.key);
    if (n >= 0) {
      e.preventDefault();
      return void setStatus(w, STATUSES[n].s);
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
    if (/^(Arrow(Up|Down|Left|Right)|Home|End|j|k)$/.test(e.key)) {
      e.preventDefault();
      move(e.key);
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
  sheet.addEventListener('close', () => {
    sheetWord = '';
    itemEl(active)?.focus({ preventScroll: true });
  });
  onPron(() => {
    render();
    const w = data.words.find((x) => x.w === sheetWord);
    if (w) renderSheet(w);
  });
  addEventListener('resize', () => dir !== 'b' && renderCover());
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
      const n = await src.importList!(items);
      // Whoever gave you this list already has it: the next "Download new" starts from here.
      if (!(await src.mark())) await src.mark(Date.now());
      ok.textContent = `${plural(n, 'word')} added or updated.`;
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
  dir = (TEST && (new URLSearchParams(location.search).get('dir') as Dir | null)) || (TEST ? (pref('cb-dash-dir') as Dir | null) : null) || 'a';
  if (!DIRS.some((x) => x.d === dir)) dir = 'a';
  document.body.dataset.dir = dir;
  let picked: Source | 'signedout';
  try {
    picked = await pickSource();
  } catch (e) {
    if ((e as { code?: string }).code === 'signed_out') {
      localStorage.removeItem('cb-token');
      return location.replace('/account?next=/brain/dashboard');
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
  const f = location.hash.slice(1);
  if (['all', 'fresh', 'learning', 'known'].includes(f)) filter = f as Filter;
  main.append(
    frame(),
    h('dialog', { id: 'd2-sheet', class: 'sheet' }),
    h('dialog', { id: 'd2-reset-dlg', class: 'modal' }),
    h('div', { id: 'd2-toast', class: 'toast', role: 'status', 'aria-live': 'polite' }),
  );
  wire();
  data = await src.load();
  // Nothing fresh to work on: open on everything.
  if (!location.hash && !data.words.some((w) => w.s === 'fresh') && data.words.length) filter = 'all';
  render(false);
  void renderShelf();
}

void start();
