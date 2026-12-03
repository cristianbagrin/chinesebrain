// The first run (/brain/start): a short game on one Taiwanese sentence. Hover 夜市, keep it, choose how Chinese Brain
// looks (each choice is the extension's real setting, previewed at once), find the word in the Dashboard, then go
// watch something. Each mission done fills a square of 你準備好了. Behind the `brain.onboard` switch (gate.ts);
// bundled to site/public/brain/onboard.js. site.js runs first: it draws the demo card when the extension isn't here,
// and tells us what was done ('cb-did').
//
// The hint sits in the page's flow, above the sentence, so nothing can push it over the title or a control; only
// its little arrow follows the word, and it's placed again whenever the sheet changes size.
import { playSave } from '../../../src/shared/sounds.ts';
import type { WordRecord } from '../../../src/shared/types.ts';
import { numberedToZhuyin, splitPinyin } from '../../../src/shared/zhuyin.ts';
import { testHost } from '../dash2/gate.ts';
import { WORDS } from '../demo-words.ts';
import { numbered, sitePron } from '../pron.ts';
import { put, wantsOnboard } from './gate.ts';

type Step = 'card' | 'stamp' | 'prefs' | 'dash' | 'watch';
type Shown = Step | 'done' | 'get';
const KEY = 'cb-onboard';

const root = document.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, el: ParentNode = document) => [...el.querySelectorAll<T>(sel)];
function h(tag: string, attrs: Record<string, string> | null, ...kids: (Node | string | null | false | undefined)[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) el.setAttribute(k, v);
  for (const k of kids) if (k) el.append(k);
  return el;
}

const editing = location.pathname.startsWith('/edit');

// ---------- Progress, kept in this browser ----------

interface Saved {
  done: Step[];
  t0?: number;
  t1?: number;
}
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    return { done: Array.isArray(v.done) ? v.done : [], t0: v.t0, t1: v.t1 };
  } catch {
    return { done: [] };
  }
}
const saved = load();
const done = new Set<Step>(saved.done);
const keep = () => put('local', KEY, JSON.stringify({ ...saved, done: [...done] }));

let ext = false;
/** The extension lets the page change the few settings below (1.9.3+). */
let canPrefs = false;
let sounds = true;
let word: { w: string; p: string; g: string } | null = null;

const order = (): Step[] => (editing ? ['card', 'stamp', 'prefs', 'dash', 'watch'] : !ext ? ['card', 'stamp'] : canPrefs ? ['card', 'stamp', 'prefs', 'dash', 'watch'] : ['card', 'stamp', 'dash', 'watch']);
const shown = (): Shown => order().find((s) => !done.has(s)) ?? (ext ? 'done' : 'get');

function mark(...steps: Step[]) {
  const before = shown();
  for (const s of steps) done.add(s);
  if (shown() === before) return;
  saved.t0 ??= Date.now();
  if (shown() === 'done') saved.t1 ??= Date.now();
  keep();
  render(true);
}

function render(moved = false) {
  const now = editing ? 'card' : shown();
  for (const li of $$('[data-box]')) {
    const s = li.dataset.box as Step;
    li.hidden = !order().includes(s);
    li.classList.toggle('done', done.has(s));
    li.classList.toggle('now', s === now);
  }
  $('[data-bar]').setAttribute('aria-label', `${order().filter((s) => done.has(s)).length} of ${order().length} done`);
  for (const el of $$('[data-say]')) el.hidden = el.dataset.say !== now;
  for (const el of $$('[data-panel]')) el.hidden = editing ? false : el.dataset.panel !== now;
  document.body.dataset.step = now;
  document.body.classList.toggle('ob-kept', done.has('stamp'));
  if (now === 'dash' || now === 'done') void latest();
  if (now === 'done') finish(moved);
  place();
  // A new mission: bring its panel into view (the hint is above it, still on screen on a phone).
  if (moved && now !== 'card' && now !== 'stamp') $(`[data-panel="${now}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}

// ---------- The hint's arrow, at the word ----------

function place() {
  const hint = $('[data-hint]');
  const at = document.body.dataset.step === 'card' || document.body.dataset.step === 'stamp';
  hint.classList.toggle('pointing', at);
  if (!at) return;
  const t = $('[data-target]').getClientRects()[0];
  const box = hint.getBoundingClientRect();
  if (!t || !box.width) return;
  const x = Math.max(18, Math.min(t.left + t.width / 2 - box.left, box.width - 18));
  hint.style.setProperty('--arrow', `${Math.round(x)}px`);
}

// ---------- The word you kept, in its squares ----------

async function latest() {
  if (ext) {
    const d = await ask<{ words: WordRecord[] }>({ type: 'allData' }).catch(() => null);
    const last = d?.words.sort((a, b) => b.updated - a.updated)[0];
    if (last) word = { w: last.w, p: last.p ?? '', g: last.g ?? '' };
  }
  word ??= { w: '夜市', p: WORDS['夜市'][0], g: WORDS['夜市'][1] };
  drawWord();
}

function readingsOf(w: string, p: string, zy: boolean): string[] {
  const n = [...w].length;
  const num = p ? numbered(p, n) : null;
  if (zy) return num ? num.split(' ').map(numberedToZhuyin) : [];
  return (p && splitPinyin(p, n)) || [];
}

function drawWord() {
  const slot = $('[data-word]');
  if (!word) return void slot.replaceChildren();
  const chars = [...word.w];
  const zy = sitePron() === 'zhuyin';
  const read = readingsOf(word.w, word.p, zy);
  const box = h(
    'div',
    { class: 'hw', lang: 'zh-Hant' },
    h('div', { class: `hw-chars${zy ? ' zy' : ''}${read.length ? '' : ' bare'}` }, ...chars.map((ch, i) => h('span', { class: 'ch', 'data-py': read[i] ?? '' }, h('b', null, ch)))),
  );
  box.style.setProperty('--box', chars.length > 3 ? '48px' : '64px');
  slot.replaceChildren(box, word.g ? h('p', { class: 'ob-gl', lang: 'en' }, word.g) : '');
}

// ---------- Make it yours: the extension's own settings, previewed on a subtitle ----------

type Over = 'zhuyin' | 'pinyin' | 'none';
const prefs = { over: 'zhuyin' as Over, translation: 'blur' as 'show' | 'blur' | 'hide', pageColors: false };
const SUB = ['我們', '一起', '去', '夜市', '吃', '晚餐', '吧', '。'];

function preview() {
  const zy = prefs.over === 'zhuyin';
  const line = $('[data-sub]');
  line.replaceChildren(
    ...SUB.map((w) => {
      const kept = w === '夜市' && prefs.pageColors ? ' st-fresh' : '';
      if (prefs.over === 'none' || !WORDS[w]) return h('span', { class: `sw${kept}` }, w);
      const read = readingsOf(w, WORDS[w][0], zy);
      if (zy) return h('span', { class: `sw${kept}` }, ...[...w].map((c, i) => h('ruby', null, c, h('rt', null, read[i] ?? ''))));
      return h('span', { class: `sw${kept}` }, h('ruby', null, w, h('rt', null, read.join(''))));
    }),
  );
  $('.ob-video').dataset.en = prefs.translation;
  $('.ob-video').classList.toggle('zy', zy);
  for (const g of $$('[data-choice]')) {
    const k = g.dataset.choice!;
    const v = k === 'over' ? prefs.over : k === 'translation' ? prefs.translation : prefs.pageColors ? 'on' : 'off';
    for (const b of $$('button', g)) b.setAttribute('aria-pressed', String(b.dataset.v === v));
  }
}

function choices() {
  for (const g of $$('[data-choice]')) {
    g.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (!v) return;
      const k = g.dataset.choice!;
      let change: Record<string, unknown>;
      if (k === 'over') {
        prefs.over = v as Over;
        change = v === 'none' ? { pinyin: false } : { pron: v, pinyin: true };
      } else if (k === 'translation') {
        prefs.translation = v as typeof prefs.translation;
        change = { translation: v };
      } else {
        prefs.pageColors = v === 'on';
        change = { pageColors: prefs.pageColors };
      }
      preview();
      if (canPrefs) void ask({ type: 'setPrefs', settings: change }).catch(() => {});
    });
  }
}

// ---------- The finish ----------

let finished = false;
function finish(fresh: boolean) {
  const n = word ? 1 : 0;
  const secs = saved.t0 && saved.t1 ? Math.max(1, Math.round((saved.t1 - saved.t0) / 1000)) : 0;
  const time = secs ? (secs < 60 ? `${secs} s` : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`) : '';
  $('[data-stats]').textContent = [n ? '1 word kept' : '', time ? `done in ${time}` : ''].filter(Boolean).join(' · ');
  if (finished) return;
  finished = true;
  document.body.classList.toggle('ob-fresh', fresh);
  if (fresh && sounds) playSave();
}

// ---------- Talking to the extension (src/content/bridge.ts) ----------

let nextId = 1;
const waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
addEventListener('message', (e) => {
  const d = e.data as { cb?: string; id?: number; result?: unknown; error?: string } | undefined;
  if (e.source !== window || d?.cb !== 'res' || d.id == null) return;
  const w = waiting.get(d.id);
  waiting.delete(d.id);
  if (d.error) w?.fail(new Error(d.error));
  else w?.ok(d.result);
});
function ask<T>(msg: Record<string, unknown>): Promise<T> {
  return new Promise<T>((ok, fail) => {
    const id = nextId++;
    waiting.set(id, { ok: ok as (v: unknown) => void, fail });
    postMessage({ cb: 'req', id, msg }, location.origin);
    setTimeout(() => waiting.has(id) && (waiting.delete(id), fail(new Error('no answer'))), 4000);
  });
}

/** The extension marks the page a moment after it loads. */
function extensionHere(ms = 900): Promise<boolean> {
  if (root.dataset.cbExt) return Promise.resolve(true);
  return new Promise((ok) => {
    const on = (e: MessageEvent) => e.source === window && e.data?.cb === 'ready' && end(true);
    const t = setTimeout(() => end(!!root.dataset.cbExt), ms);
    const end = (v: boolean) => {
      removeEventListener('message', on);
      clearTimeout(t);
      ok(v);
    };
    addEventListener('message', on);
  });
}

/** The extension's settings as they are now (never a guess: its defaults change between versions). */
async function readPrefs() {
  const p = await ask<{ sounds?: boolean; can?: string[]; now?: { pron?: string; pinyin?: boolean; translation?: string; pageColors?: boolean } }>({ type: 'prefs' }).catch(() => null);
  sounds = p?.sounds ?? true;
  canPrefs = !!p?.can?.includes('pageColors');
  if (!p?.now) return;
  prefs.over = p.now.pinyin === false ? 'none' : p.now.pron === 'pinyin' ? 'pinyin' : 'zhuyin';
  if (p.now.translation === 'show' || p.now.translation === 'blur' || p.now.translation === 'hide') prefs.translation = p.now.translation;
  prefs.pageColors = !!p.now.pageColors;
  preview();
}

// ---------- Start ----------
// Decorative Chinese (the progress squares, the hint, the preview, the 讚 finish) carries data-cb-own in start.html:
// the extension's lookup and page colors leave it alone, so only the sentence (and the kept word) opens a card.

function startOver() {
  const b = h('button', { type: 'button', class: 'picker' }, 'Start over');
  b.addEventListener('click', () => {
    put('local', KEY, null);
    location.reload();
  });
  document.body.append(b);
}

async function start() {
  if (!editing && !(await wantsOnboard())) return location.replace('/brain/guide#welcome');
  render();
  root.classList.remove('deciding');
  if (editing) return;
  if (testHost()) startOver();

  addEventListener('cb-did', (e) => {
    const { did, word: w } = (e as CustomEvent<{ did: string; word?: string }>).detail;
    if (did === 'card' || did === 'select') mark('card');
    if (did !== 'stamp') return;
    if (w && WORDS[w]) word = { w, p: WORDS[w][0], g: WORDS[w][1] };
    mark('card', 'stamp');
  });
  for (const a of $$('[data-next]')) a.addEventListener('click', () => mark(a.dataset.next as Step));
  new ResizeObserver(place).observe($('.ob-sheet'));
  void document.fonts?.ready.then(place);
  choices();
  preview();

  ext = await extensionHere();
  if (ext) {
    await readPrefs();
    // Changed in the toolbar menu or Settings meanwhile: the choices follow.
    addEventListener('focus', () => void readPrefs());
    // Chrome (and Edge, Brave…): pin the button, and tabs from before the install need a reload.
    if (/Chrome\/|Chromium\//.test(navigator.userAgent)) $('[data-chrome]').hidden = false;
  }
  render();
}

void start();
