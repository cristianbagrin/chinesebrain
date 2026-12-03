// The first run (/brain/start): one Taiwanese sentence, the first word marked on it, then where to read next.
// Behind the `brain.onboard` switch (gate.ts); bundled to site/public/brain/onboard.js. site.js runs first: it draws
// the demo card when the extension isn't here, and tells us what was done ('cb-did').
//
// Three looks of the same page, for Chris to compare on staging and locally (?onboard=a|b|c):
//   a  one step at a time: only the next thing to do is on screen (the pick)
//   b  a checklist that ticks itself, in any order
//   c  hints in place: no list, a note beside the word that moves along as you go
import { numberedToZhuyin, splitPinyin } from '../../../src/shared/zhuyin.ts';
import type { WordRecord } from '../../../src/shared/types.ts';
import { testHost } from '../dash2/gate.ts';
import { WORDS } from '../demo-words.ts';
import { numbered, onPron, setSitePron, sitePron } from '../pron.ts';
import { LOOKS, onboardLook, put, type Look } from './gate.ts';

type Step = 'card' | 'stamp' | 'dash' | 'go';
const STEPS: Step[] = ['card', 'stamp', 'dash', 'go'];
/** Without the extension (a phone, Safari): try the card, then get it. The Dashboard and reading need it. */
const steps = (): Step[] => (root.dataset.cbExt || editing ? STEPS : ['card', 'stamp']);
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
let look: Look = 'a';
const done = new Set<Step>(load());
let word: { w: string; p: string; g: string } | null = null;

function load(): Step[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((s): s is Step => STEPS.includes(s)) : [];
  } catch {
    return [];
  }
}

function mark(...steps: Step[]) {
  let changed = false;
  for (const s of steps) if (!done.has(s)) done.add(s), (changed = true);
  if (!changed) return;
  put('local', KEY, JSON.stringify([...done]));
  render();
}

/** What's on now: the first two steps one after the other, then the Dashboard and the reading together. */
function now(): Step[] {
  if (!done.has('card')) return ['card'];
  if (!done.has('stamp')) return ['stamp'];
  return STEPS.filter((s) => (s === 'dash' || s === 'go') && !done.has(s));
}

function render() {
  document.body.dataset.look = look;
  const on = now();
  const reached = done.has('stamp');
  for (const li of $$('[data-step]')) {
    const s = li.dataset.step as Step;
    li.classList.toggle('done', done.has(s));
    li.classList.toggle('now', on.includes(s) || (reached && (s === 'dash' || s === 'go')));
    li.classList.toggle('later', !done.has(s) && !on.includes(s) && !(reached && (s === 'dash' || s === 'go')));
  }
  const of = steps().length;
  const n = steps().filter((s) => done.has(s)).length;
  $('[data-count]').textContent = look === 'b' ? `${n} of ${of}` : '';
  document.body.classList.toggle('ob-reached', reached);
  document.body.classList.toggle('ob-all', n === of);
  hint();
}

// ---------- c: the note beside the word ----------

function hint() {
  const box = $('[data-hint]');
  const step = look === 'c' && !editing ? now()[0] : undefined;
  if (step !== 'card' && step !== 'stamp') return void (box.hidden = true);
  const li = $(`[data-step="${step}"] .ob-step`);
  box.replaceChildren(...[...li.children].map((c) => c.cloneNode(true)));
  box.dataset.for = step;
  box.hidden = false;
  place();
}

/** Above the word (the card opens below it), pointing down at it. */
function place() {
  const box = $('[data-hint]');
  if (box.hidden) return;
  const anchor = box.dataset.for === 'card' ? $('[data-target]') : $('.ob-line');
  const r = anchor.getClientRects()[0] ?? anchor.getBoundingClientRect();
  const w = box.offsetWidth;
  const mid = box.dataset.for === 'card' ? r.left + r.width / 2 : r.left + Math.min(r.width, 360) / 2;
  const left = Math.max(12, Math.min(mid + scrollX - w / 2, scrollX + root.clientWidth - w - 12));
  box.style.left = `${left}px`;
  box.style.top = `${r.top + scrollY - box.offsetHeight - 14}px`;
  box.style.setProperty('--arrow', `${Math.round(mid + scrollX - left)}px`);
}

// ---------- The word you kept, in its squares ----------

async function latest(): Promise<void> {
  if (root.dataset.cbExt) {
    const d = await ask<{ words: WordRecord[] }>({ type: 'allData' }).catch(() => null);
    const last = d?.words.sort((a, b) => b.updated - a.updated)[0];
    if (last) word = { w: last.w, p: last.p ?? '', g: last.g ?? '' };
  }
  drawWord();
}

function drawWord() {
  const slot = $('[data-word]');
  if (!word) return void slot.replaceChildren();
  const chars = [...word.w];
  const zy = sitePron() === 'zhuyin';
  const num = word.p ? numbered(word.p, chars.length) : null;
  const syl = num ? num.split(' ').map((n) => (zy ? numberedToZhuyin(n) : '')) : null;
  const py = zy ? null : word.p ? splitPinyin(word.p, chars.length) : null;
  const read = (i: number) => (zy ? syl?.[i] : py?.[i]) ?? '';
  const box = h(
    'div',
    { class: 'hw', lang: 'zh-Hant' },
    h('div', { class: `hw-chars${zy ? ' zy' : ''}${chars.every((_, i) => !read(i)) ? ' bare' : ''}` }, ...chars.map((ch, i) => h('span', { class: 'ch', 'data-py': read(i) }, h('b', null, ch)))),
  );
  box.style.setProperty('--box', chars.length > 3 ? '48px' : '64px');
  slot.replaceChildren(box, word.g ? h('p', { class: 'ob-gl', lang: 'en' }, word.g) : '');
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

// ---------- 注音 or pinyin ----------

/** On the sheet: the extension's own setting when it lets the page change it (1.9.3+), else this site's. */
async function readings(ext: boolean) {
  const seg = $('[data-pron]');
  let viaExt = false;
  if (ext) {
    const prefs = await ask<{ can?: string[] }>({ type: 'prefs' }).catch(() => null);
    if (!prefs?.can?.includes('pron')) return; // an older version: its Settings has the choice
    viaExt = true;
  }
  const show = () => {
    for (const b of $$('button', seg)) b.setAttribute('aria-pressed', String(b.dataset.p === sitePron()));
    drawWord();
  };
  seg.addEventListener('click', (e) => {
    const p = (e.target as HTMLElement).closest<HTMLElement>('[data-p]')?.dataset.p;
    if ((p !== 'zhuyin' && p !== 'pinyin') || p === sitePron()) return;
    if (viaExt) void ask({ type: 'setPron', pron: p });
    else setSitePron(p);
  });
  onPron(show);
  show();
  seg.hidden = false;
}

// ---------- Staging's picker ----------

function picker() {
  const box = h('div', { class: 'picker', role: 'group', 'aria-label': 'Look' });
  for (const { l, name } of LOOKS) {
    const b = h('button', { type: 'button', 'data-l': l, 'aria-pressed': String(l === look) }, h('b', null, l.toUpperCase()), h('span', { class: 'pk-name' }, name));
    box.append(b);
  }
  const again = h('button', { type: 'button', 'data-again': '' }, 'Start over');
  box.append(again);
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-again]')) {
      put('local', KEY, null);
      location.reload();
      return;
    }
    const b = t.closest<HTMLElement>('[data-l]');
    if (!b) return;
    look = b.dataset.l as Look;
    put('session', 'cb-onboard', look);
    put('local', 'cb-onboard-look', look);
    for (const x of $$('[data-l]', box)) x.setAttribute('aria-pressed', String(x === b));
    render();
  });
  document.body.append(box);
}

// ---------- Start ----------

async function start() {
  if (editing) {
    // Chris edits the words: every step on show.
    look = 'b';
    root.classList.remove('deciding');
    return render();
  }
  const l = await onboardLook();
  if (!l) return location.replace('/brain/guide#welcome');
  look = l;
  render();
  root.classList.remove('deciding');
  if (testHost()) picker();

  addEventListener('cb-did', (e) => {
    const { did, word: w } = (e as CustomEvent<{ did: string; word?: string }>).detail;
    if (did === 'card' || did === 'select') mark('card');
    if (did !== 'stamp') return;
    if (w && WORDS[w]) word = { w, p: WORDS[w][0], g: WORDS[w][1] };
    mark('card', 'stamp');
    void latest();
  });
  for (const a of $$('[data-done]')) a.addEventListener('click', () => mark(a.dataset.done as Step));
  addEventListener('resize', place);

  const ext = await extensionHere();
  // Chrome (and Edge, Brave…): pin the button, and tabs from before the install need a reload.
  if (ext && /Chrome\/|Chromium\//.test(navigator.userAgent)) $('[data-chrome]').hidden = false;
  void readings(ext);
  render();
  if (done.has('stamp')) void latest();
  place();
}

void start();
