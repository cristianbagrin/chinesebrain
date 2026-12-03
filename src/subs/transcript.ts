import { state } from '../content/state.ts';
import { CJK } from '../shared/dict.ts';
import { numberedToZhuyin, pron } from '../shared/zhuyin.ts';
import { stripNote } from './cues.ts';
import { clock } from '../shared/time.ts';
import type { Status } from '../shared/types.ts';
import type { VideoSubs } from './base.ts';
import css from './transcript.css';

declare const __TEST__: boolean;

/** The word with 注音 over each character, when 注音 is chosen and the reading pairs up. */
function zyRuby(word: string, numbered: string): HTMLElement | null {
  const chars = [...word];
  const sylls = numbered.split(/\s+/).filter(Boolean);
  if (state.settings.pron !== 'zhuyin' || sylls.length !== chars.length) return null;
  const ruby = document.createElement('ruby');
  chars.forEach((c, i) => {
    const rt = document.createElement('rt');
    rt.textContent = numberedToZhuyin(sylls[i]);
    ruby.append(c, rt);
  });
  return ruby;
}

function el(tag: string, cls?: string, ...kids: (Node | string | null | false | undefined)[]) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
}

interface LearnRow {
  w: string;
  count: number;
  first: number;
  status: Status | undefined;
  py: string;
  g: string;
  zipf: number;
}

/**
 * Transcript and "learn first" list for the current video. Sits in YouTube's
 * right-hand column in the default view, and over the right side of the
 * player in theater mode and fullscreen.
 */
export class Transcript {
  private subs: VideoSubs;
  private host: HTMLElement;
  private root: ShadowRoot;
  private box: HTMLElement;
  private body: HTMLElement;
  private tabs: HTMLElement;
  open = false;
  private tab: 'lines' | 'learn' = 'lines';
  private lineEls: HTMLElement[] = [];
  private active = -1;
  private userScrollAt = 0;
  private glossCache = new Map<string, { py: string; g: string; zipf: number }>();

  constructor(subs: VideoSubs) {
    this.subs = subs;
    this.host = document.createElement('div');
    this.host.dataset.cbOwn = '';
    if (__TEST__) this.host.id = 'cb-transcript';
    this.root = this.host.attachShadow({ mode: __TEST__ ? 'open' : 'closed' });
    const style = document.createElement('style');
    style.textContent = css;
    this.tabs = el('div', 'tabs');
    this.body = el('div', 'body');
    const close = el('button', 'close', '×');
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.toggle(false));
    this.box = el('div', 'box', el('div', 'top', this.tabs, close), this.body);
    this.root.append(style, this.box);
    for (const t of ['click', 'mousedown', 'mouseup', 'dblclick', 'pointerdown', 'pointerup', 'wheel']) {
      this.host.addEventListener(t, (e) => e.stopPropagation());
    }
    this.body.addEventListener('wheel', () => (this.userScrollAt = Date.now()), { passive: true });
    this.body.addEventListener('mouseover', (e) => {
      if ((e.target as HTMLElement).closest('.tok') && !this.subs.popupPinned) void this.subs.showFor(e, false);
    });
    this.body.addEventListener('mouseout', (e) => {
      if ((e.target as HTMLElement).closest('.tok')) this.subs.hideCardSoon();
    });
    this.body.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('fullscreenchange', () => this.place());
    state.onChange(() => this.open && this.render());
  }

  toggle(force?: boolean) {
    if (this.suspended && force !== false) return;
    this.open = force ?? !this.open;
    if (this.open) {
      this.place();
      this.render();
    } else {
      this.host.remove();
      this.subs.setRightInset(0);
    }
  }

  private suspended = false;

  /** The subtitles switch: when off, the panel goes too (and comes back when switched on). */
  setSuspended(off: boolean) {
    if (off === this.suspended) return;
    this.suspended = off;
    if (off) {
      this.host.remove();
      this.subs.setRightInset(0);
    } else if (this.open) {
      this.place();
      this.render();
    }
  }

  /** Called when the cues, tokens or translation change. */
  refresh() {
    if (this.open) this.render();
  }

  /** Mount beside the video (YouTube's side column) when the site has room, otherwise over the player. */
  place() {
    if (!this.open || this.suspended) return;
    const inSide = this.subs.placeTranscript(this.host);
    if (inSide == null) return;
    // Over the player, keep the subtitles clear of the panel.
    this.subs.setRightInset(inSide ? 0 : this.host.offsetWidth + 24);
  }

  /** Highlight the current line (and keep it in view unless the user is scrolling). */
  setActive(i: number) {
    if (!this.open || this.tab !== 'lines' || i === this.active) return;
    this.lineEls[this.active]?.classList.remove('now');
    this.active = i;
    const elx = this.lineEls[i];
    if (!elx) return;
    elx.classList.add('now');
    if (Date.now() - this.userScrollAt > 4000) {
      const b = this.body;
      const top = elx.offsetTop - b.clientHeight / 3;
      b.scrollTo({ top, behavior: 'smooth' });
    }
  }

  private render() {
    this.place();
    const tab = (id: 'lines' | 'learn', label: string) => {
      const b = el('button', id === this.tab ? 'on' : '', label);
      b.addEventListener('click', () => {
        this.tab = id;
        this.render();
      });
      return b;
    };
    this.tabs.replaceChildren(tab('lines', 'Transcript'), tab('learn', 'Learn first'));
    if (this.tab === 'lines') this.renderLines();
    else void this.renderLearn();
  }

  private renderLines() {
    const { cues, tokens, trans, notes } = this.subs.data();
    const s = state.settings;
    this.lineEls = cues.map((c, i) => {
      const zh = el('div', 'zh');
      (tokens[i] ?? []).forEach((t, k) => {
        const text = t.trad ?? t.text;
        if (!t.word && !CJK.test(t.text)) return zh.append(text);
        const span = el('span', 'tok', text);
        span.dataset.k = String(k);
        span.dataset.line = String(i);
        const st = state.status(t.word);
        if (st) span.classList.add('st-' + st);
        zh.append(span);
      });
      const tr = stripNote(trans[i] ?? '', notes[i] ?? '');
      const en = s.translation !== 'hide' && tr ? el('div', `en${s.translation === 'blur' ? ' blur' : ''}`, tr) : null;
      const note = notes[i] ? el('div', 'note', notes[i]) : null;
      const line = el('div', 'line', el('button', 'time', clock(c.start)), el('div', 'txt', zh, note, en));
      line.dataset.i = String(i);
      return line;
    });
    this.body.replaceChildren(...this.lineEls);
    const cur = this.active;
    this.active = -1;
    this.setActive(cur >= 0 ? cur : this.subs.currentLine());
  }

  private async renderLearn() {
    const { cues, tokens } = this.subs.data();
    const rows = new Map<string, LearnRow>();
    let total = 0;
    let known = 0;
    tokens.forEach((line, i) =>
      line.forEach((t) => {
        if (!t.word || !CJK.test(t.text)) return;
        total++;
        const st = state.status(t.word);
        if (st === 'known') return known++;
        const r = rows.get(t.word);
        if (r) r.count++;
        else rows.set(t.word, { w: t.word, count: 1, first: i, status: st, py: t.py ?? '', g: '', zipf: 0 });
      }),
    );
    const missing = [...rows.keys()].filter((w) => !this.glossCache.has(w));
    if (missing.length) {
      const res: Record<string, { py: string; g: string; zipf: number }> = await browser.runtime.sendMessage({ type: 'glosses', words: missing });
      for (const [w, v] of Object.entries(res)) this.glossCache.set(w, v);
    }
    // The video (or tab) may have changed while we waited.
    if (this.tab !== 'learn' || this.subs.data().tokens !== tokens) return;
    for (const r of rows.values()) {
      const g = this.glossCache.get(r.w);
      if (g) Object.assign(r, { g: g.g, zipf: g.zipf, py: r.py || g.py });
    }
    // Most useful first: how often it comes up here, weighted by how common it is in general.
    const score = (r: LearnRow) => r.count * (1 + Math.max(0, r.zipf - 30) / 10);
    const list = [...rows.values()].filter((r) => r.g).sort((a, b) => score(b) - score(a)).slice(0, 40);
    let gained = known;
    const top = list.slice(0, 15);
    for (const r of top) gained += r.count;
    const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

    const head = el(
      'div',
      'learnhead',
      total ? `You know ${pct(known)}% of the words here. Learn the top ${top.length} below and that becomes ${pct(gained)}%.` : 'No words yet.',
    );
    const items = list.map((r) => {
      const stamps = el('span', 'stamps');
      for (const [s, zh] of [
        ['fresh', '新'],
        ['learning', '學'],
        ['known', '熟'],
      ] as [Status, string][]) {
        const b = el('button', `stamp ${s}${r.status === s ? ' on' : ''}`, zh);
        b.setAttribute('aria-label', s);
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          browser.runtime.sendMessage({ type: 'setStatus', word: r.w, status: r.status === s ? null : s });
        });
        stamps.append(b);
      }
      const row = el(
        'div',
        `learn${r.status ? ' st-' + r.status : ''}`,
        el('span', 'lw', zyRuby(r.w, r.py) ?? r.w),
        el('span', 'lpy', zyRuby(r.w, r.py) ? '' : pron(r.py, state.settings.pron)),
        el('span', 'lg', r.g),
        el('span', 'lc', `×${r.count}`),
        stamps,
      );
      row.setAttribute('aria-label', `${r.w}, first heard at ${clock(cues[r.first]?.start ?? 0)}`);
      row.dataset.seek = String(r.first);
      return row;
    });
    this.body.replaceChildren(head, ...items);
  }

  private onClick(e: Event) {
    const t = e.target as HTMLElement;
    if (t.closest('.tok')) {
      void this.subs.showFor(e, true);
      return;
    }
    const line = t.closest('.line') as HTMLElement | null;
    if (line) return this.subs.seekTo(Number(line.dataset.i));
    const learn = t.closest('.learn') as HTMLElement | null;
    if (learn) this.subs.seekTo(Number(learn.dataset.seek));
  }
}
