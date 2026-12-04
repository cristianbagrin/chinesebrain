// The first run (/brain/start): a short game on one Taiwanese sentence. Hover 夜市, then stamp three words, one per
// status (新 new, 學 learning, 熟 known): each fills its slot under the sentence, which says what the status means, so
// the word list grows in place and nobody leaves the page. With the extension: make it yours (its real settings,
// previewed at once), then the 好 finish with somewhere to watch. Without it: the stores. Each step done inks a
// square (一 to 五). Behind the `brain.onboard` switch (gate.ts); bundled to site/public/brain/onboard.js. site.js
// runs first: it draws the demo card when the extension isn't here, and tells us what was done ('cb-did').
//
// Nothing jumps: the hint keeps one height (every step's words are stacked in the same cell, only the current one
// shown), the slots are drawn from the start, and the panels below the sheet (stacked the same way) open only once
// the stamps are done, below everything you're looking at.
import { playSave } from '../../../src/shared/sounds.ts';
import type { Status, WordRecord } from '../../../src/shared/types.ts';
import { numberedToZhuyin, splitPinyin } from '../../../src/shared/zhuyin.ts';
import { testHost } from '../dash2/gate.ts';
import { WORDS } from '../demo-words.ts';
import { numbered, onPron, sitePron } from '../pron.ts';
import { put, wantsOnboard } from './gate.ts';

type Step = 'card' | Status | 'prefs';
type Shown = Step | 'done' | 'get';
const STATUSES: Status[] = ['fresh', 'learning', 'known'];
/** The word each status asks for first; another word of the sentence when that one went to another status. */
const ASK: Record<Status, string[]> = { fresh: ['夜市', '一起'], learning: ['晚餐', '吃'], known: ['我們', '去'] };
const KEY = 'cb-onboard';
const VERSION = 2;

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
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Progress, kept in this browser (version-gated: an older run's shape starts over) ----------

interface Saved {
  v: number;
  done: Step[];
  /** When this run began: with the extension, only words stamped since then fill the slots. */
  t0: number;
  slots: Partial<Record<Status, string>>;
}
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    if (v.v === VERSION && Array.isArray(v.done)) return { v: VERSION, done: v.done, t0: v.t0 ?? Date.now(), slots: v.slots ?? {} };
  } catch {
    /* start over */
  }
  return { v: VERSION, done: [], t0: Date.now(), slots: {} };
}
const saved = load();
const done = new Set<Step>(saved.done);
const keep = () => put('local', KEY, JSON.stringify({ ...saved, done: [...done] }));

let ext = false;
/** The extension lets the page change the few settings below (1.9.3+). */
let canPrefs = false;
let sounds = true;

const order = (): Step[] => (ext && canPrefs ? ['card', ...STATUSES, 'prefs'] : ['card', ...STATUSES]);
const shown = (): Shown => (editing ? 'card' : (order().find((s) => !done.has(s)) ?? (ext ? 'done' : 'get')));

function mark(...steps: Step[]) {
  const before = shown();
  for (const s of steps) done.add(s);
  keep();
  render(shown() !== before);
}

// ---------- Which word each step asks for ----------

const used = () => new Set(Object.values(saved.slots));
function asked(s: Status): string {
  return ASK[s].find((w) => !used().has(w)) ?? ASK[s][0];
}
/** The word the hint points at now. */
function target(): string | null {
  const now = shown();
  if (now === 'card') return '夜市';
  return STATUSES.includes(now as Status) ? asked(now as Status) : null;
}

// ---------- Drawing ----------

function render(moved = false) {
  const now = shown();
  const ord = order();
  for (const li of $$('[data-box]')) {
    const s = li.dataset.box as Step;
    li.hidden = !ord.includes(s);
    li.classList.toggle('done', done.has(s));
    li.classList.toggle('now', s === now);
  }
  $('[data-bar]').setAttribute('aria-label', `${ord.filter((s) => done.has(s)).length} of ${ord.length} done`);
  for (const el of $$('[data-say]')) el.classList.toggle('on', el.dataset.say === now);
  // The hint's words follow the word asked for.
  for (const st of STATUSES) for (const el of $$(`[data-say="${st}"] [data-tw]`)) el.textContent = asked(st);
  const t = target();
  for (const el of $$('.ob-line .w')) {
    const on = el.dataset.w === t;
    el.classList.toggle('ob-target', on);
    // Keyboard: the word asked for can be reached with Tab and opens with Enter (the demo card, without the extension).
    if (on && !ext) el.tabIndex = 0;
    else el.removeAttribute('tabindex');
  }
  drawSlots();
  const stage = $('[data-stage]');
  const open = editing || now === 'prefs' || now === 'done' || now === 'get';
  if (open && stage.hidden) {
    stage.hidden = false;
    if (moved) stage.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' });
  }
  for (const el of $$('[data-panel]')) el.classList.toggle('on', editing ? el.dataset.panel === 'prefs' : el.dataset.panel === now);
  document.body.dataset.step = now;
  if (now === 'done') finish(moved);
  place();
}

function readingsOf(w: string, p: string, zy: boolean): string[] {
  const n = [...w].length;
  const num = p ? numbered(p, n) : null;
  if (zy) return num ? num.split(' ').map(numberedToZhuyin) : [];
  return (p && splitPinyin(p, n)) || [];
}

/** The word in a slot: its characters with their readings, and its meaning. */
function slotWord(w: string): HTMLElement {
  const zy = sitePron() === 'zhuyin';
  const [p, g] = WORDS[w] ?? ['', ''];
  const read = readingsOf(w, p, zy);
  return h(
    'span',
    { class: 'ob-sw' },
    h('span', { class: `ob-sw-zh${zy ? ' zy' : ''}`, lang: 'zh-Hant' }, ...[...w].map((ch, i) => h('ruby', null, ch, h('rt', null, read[i] ?? '')))),
    h('span', { class: 'ob-sw-en', lang: 'en' }, g),
  );
}

function drawSlots() {
  const now = shown();
  for (const li of $$('[data-slot]')) {
    const s = li.dataset.slot as Status;
    const w = saved.slots[s];
    li.classList.toggle('filled', !!w);
    li.classList.toggle('now', s === now);
    const box = $('.ob-slot-word', li);
    if (box.dataset.w !== (w ?? '')) {
      box.dataset.w = w ?? '';
      box.replaceChildren(w ? slotWord(w) : '');
    }
  }
}

// ---------- The hint's arrow, at the word asked for ----------

function place() {
  const hint = $('[data-hint]');
  const el = $$('.ob-line .w.ob-target')[0];
  hint.classList.toggle('pointing', !!el);
  if (!el) return;
  const t = el.getClientRects()[0];
  const box = hint.getBoundingClientRect();
  if (!t || !box.width) return;
  const x = Math.max(18, Math.min(t.left + t.width / 2 - box.left, box.width - 18));
  hint.style.setProperty('--arrow', `${Math.round(x)}px`);
}

// ---------- Stamps ----------

/** Fills the first empty slot a stamp answers: its own status, with a word not yet in another slot. */
function stamped(w: string, s: Status | null) {
  // A word changed to another status, or cleared, leaves its old slot.
  for (const st of STATUSES) if (saved.slots[st] === w && st !== s) delete saved.slots[st];
  if (s && !saved.slots[s]) saved.slots[s] = w;
  const fill: Step[] = ['card'];
  for (const st of STATUSES) if (saved.slots[st]) fill.push(st);
  for (const st of STATUSES) if (!saved.slots[st]) done.delete(st);
  mark(...fill);
}

/** The sentence's words, as the demo card stamped them (no extension). */
function demoStatus(el: HTMLElement): Status | null {
  return STATUSES.find((s) => el.classList.contains(`st-${s}`)) ?? null;
}

const SENTENCE = () => [...new Set($$('.ob-line .w').map((el) => el.dataset.w!))];

/** With the extension: what it has for the sentence's words, stamped since this run began. */
async function fromExtension() {
  const d = await ask<{ words: WordRecord[] }>({ type: 'allData' }).catch(() => null);
  if (!d) return;
  const mine = new Map(d.words.filter((r) => SENTENCE().includes(r.w)).map((r) => [r.w, r]));
  // Words this run had in a slot that the list no longer has, or has at another status, leave it.
  for (const st of STATUSES) {
    const w = saved.slots[st];
    if (w && mine.get(w)?.s !== st) delete saved.slots[st];
  }
  for (const r of [...mine.values()].filter((r) => r.updated >= saved.t0).sort((a, b) => a.updated - b.updated)) {
    if (!saved.slots[r.s] && !Object.values(saved.slots).includes(r.w)) saved.slots[r.s] = r.w;
  }
  paint(mine);
  const fill: Step[] = [];
  for (const st of STATUSES) if (saved.slots[st]) fill.push(st);
  for (const st of STATUSES) if (!saved.slots[st]) done.delete(st);
  if (fill.length) fill.unshift('card');
  mark(...fill);
}

// ---------- Colors on this page, whatever the extension's colors setting ----------
// The extension colors words with the CSS Custom Highlight API when its colors are on here. When they're off (or
// it hasn't got to the sentence yet), the page colors the sentence itself, under the text like a highlighter.

function extensionColors(el: Element): boolean {
  const reg = (CSS as unknown as { highlights?: Map<string, Set<Range>> }).highlights;
  if (!reg) return false;
  for (const name of ['cb-fresh', 'cb-learning', 'cb-known']) {
    for (const r of reg.get(name) ?? []) if (el.contains(r.startContainer)) return true;
  }
  return false;
}

let last = new Map<string, WordRecord>();
function paint(mine = last) {
  last = mine;
  const line = $('.ob-line');
  const theirs = extensionColors(line);
  for (const el of $$('.ob-line .w')) {
    const s = theirs ? undefined : mine.get(el.dataset.w!)?.s;
    for (const st of STATUSES) el.classList.toggle(`st-${st}`, st === s);
  }
}
/** The extension paints a moment after a change: look again once it has. */
function repaintSoon() {
  for (const ms of [400, 1200, 2500]) setTimeout(() => paint(), ms);
}

// ---------- Make it yours: the extension's own settings, previewed on a subtitle ----------

type Over = 'zhuyin' | 'pinyin' | 'none';
const prefs = { over: 'zhuyin' as Over, translation: 'blur' as 'show' | 'blur' | 'hide', pageColors: false };
const SUB = ['我們', '一起', '去', '夜市', '吃', '晚餐', '吧', '。'];

function preview() {
  const zy = prefs.over === 'zhuyin';
  const line = $('[data-sub]');
  const st = new Map(Object.entries(saved.slots).map(([s, w]) => [w, s]));
  line.replaceChildren(
    ...SUB.map((w) => {
      const kept = prefs.pageColors && st.has(w) ? ` st-${st.get(w)}` : '';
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
      if (canPrefs) void ask({ type: 'setPrefs', settings: change }).then(repaintSoon, () => {});
    });
  }
}

// ---------- The finish ----------

let finished = false;
function finish(fresh: boolean) {
  $('[data-hao]').textContent = sitePron() === 'zhuyin' ? 'ㄏㄠˇ' : 'hǎo';
  if (finished) return;
  finished = true;
  document.body.classList.toggle('ob-fresh', fresh);
  if (fresh && sounds) playSave();
}

// ---------- Phones: the extension is for computers ----------

function phone() {
  const ua = navigator.userAgent;
  const on = /Mobi|Android|iPhone|iPad/.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)) || matchMedia('(hover: none) and (pointer: coarse)').matches;
  document.body.classList.toggle('ob-on-phone', on);
  const b = $<HTMLButtonElement>('[data-copy]');
  b.addEventListener('click', async () => {
    const url = `${location.origin}/brain/start`;
    try {
      if (navigator.share) await navigator.share({ url });
      else await navigator.clipboard.writeText(url);
      if (!navigator.share) b.textContent = 'Copied';
    } catch {
      /* closed */
    }
  });
  for (const a of $$('.ob-get [data-store]')) {
    if (on) {
      a.setAttribute('aria-disabled', 'true');
      a.tabIndex = -1;
      a.addEventListener('click', (e) => e.preventDefault());
    }
  }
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
// Decorative Chinese (the progress squares, the hint, the slots, the preview, the 好 finish) carries data-cb-own in
// start.html: the extension's lookup and page colors leave it alone, so only the sentence opens a card.

function startOver() {
  const b = h('button', { type: 'button', class: 'picker' }, 'Start over');
  b.addEventListener('click', () => {
    put('local', KEY, null);
    put('local', 'cb-demo-stamps', null);
    location.reload();
  });
  document.body.append(b);
}

async function start() {
  if (!editing && !(await wantsOnboard())) return location.replace('/brain/guide#welcome');
  // Without the extension, stamps kept from an earlier visit (site/src/demo-keep.ts) count.
  for (const el of $$('.ob-line .w')) {
    const s = demoStatus(el);
    if (s && !saved.slots[s] && !used().has(el.dataset.w!)) saved.slots[s] = el.dataset.w!;
  }
  // At /edit every step's words show at once, one under the other, so each can be changed.
  document.body.classList.toggle('ob-editing', editing);
  render();
  root.classList.remove('deciding');
  if (editing) return;
  if (testHost()) startOver();
  phone();

  addEventListener('cb-did', (e) => {
    const { did, word: w } = (e as CustomEvent<{ did: string; word?: string }>).detail;
    if (did === 'card' || did === 'select') mark('card');
    if (did !== 'stamp') return;
    // The extension says only that something was stamped: ask it what.
    if (ext) return void fromExtension().then(repaintSoon);
    if (w) stamped(w, $$(`.ob-line .w[data-w="${w}"]`).map(demoStatus)[0] ?? null);
  });
  // A stamp taken off with 0 on the demo card: watch the sentence's classes.
  new MutationObserver(() => {
    if (ext) return;
    for (const st of STATUSES) {
      const w = saved.slots[st];
      const el = w ? $$(`.ob-line .w[data-w="${w}"]`)[0] : null;
      if (el && demoStatus(el) !== st) stamped(w!, demoStatus(el));
    }
  }).observe($('.ob-line'), { subtree: true, attributes: true, attributeFilter: ['class'] });
  // Keyboard, without the extension: Enter or Space on the word asked for opens its card, like hovering it.
  $('.ob-line').addEventListener('keydown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.w');
    if (ext || !el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  });
  $('.ob-line').addEventListener('focusin', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.w');
    if (!ext && el) el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  });
  for (const a of $$('[data-next]')) a.addEventListener('click', () => mark(a.dataset.next as Step));
  new ResizeObserver(place).observe($('.ob-sheet'));
  void document.fonts?.ready.then(place);
  onPron(() => {
    for (const box of $$('.ob-slot-word')) box.dataset.w = '';
    render();
  });
  choices();
  preview();

  ext = await extensionHere();
  if (ext) {
    document.body.classList.add('ob-ext');
    await readPrefs();
    await fromExtension();
    repaintSoon();
    // Changed in the toolbar menu, Settings or the Dashboard meanwhile: the choices and the words follow.
    addEventListener('focus', () => {
      void readPrefs();
      void fromExtension();
    });
    // Chrome (and Edge, Brave…): pin the button, and tabs from before the install need a reload.
    if (/Chrome\/|Chromium\//.test(navigator.userAgent)) $('[data-chrome]').hidden = false;
  }
  render();
}

void start();
