import { CJK } from '../shared/dict.ts';
import { numberedToMarked } from '../shared/pinyin.ts';
import { numberedToZhuyin } from '../shared/zhuyin.ts';
import { TRANS_LANG, type Context, type Status, type Token } from '../shared/types.ts';
import { lookupText } from '../content/lookup.ts';
import { cardTakes, isTyping, onKeydown } from '../content/keys.ts';
import { actionFor } from '../shared/keys.ts';
import type { Popup } from '../content/popup.ts';
import { state } from '../content/state.ts';
import { alignTranslation, cueAt, cueBefore, splitNote, stripNote, type Cue } from './cues.ts';
import { Controls } from './controls.ts';
import { Transcript } from './transcript.ts';
import css from './overlay.css';

declare const __TEST__: boolean;

const TRANSLATION_MODES = ['show', 'blur', 'hide'] as const;

/** The Chinese track a video site gave us. */
export interface SourceTrack {
  languageCode: string;
  name: string;
}

export type GeminiState = { state: 'idle' | 'working' | 'error'; error?: string; done?: number; total?: number; pct?: number };

/**
 * Our subtitles over a video player: the Chinese line split into words (status colors,
 * pinyin or 注音 over them, hover and click for the card, click-to-stamp), the English line,
 * line keys (previous, replay, next, loop, shadowing), the transcript and "learn first"
 * panel, and the 中 switch with its panel. Each site (src/youtube, src/netflix) supplies the
 * subtitle tracks and says where its player, video and controls are.
 */
export abstract class VideoSubs {
  /** Where cards opened from these subtitles say they came from. */
  abstract readonly site: 'yt' | 'nf';
  protected popup: Popup;
  /** The video being watched ('' when none). */
  protected videoId = '';
  protected src: SourceTrack | undefined;
  protected cues: Cue[] = [];
  protected tokens: Token[][] = [];
  protected trans: string[] = [];
  /** English asides split off the Chinese lines ("(Note: …)"), shown on their own line. */
  protected notes: string[] = [];
  protected trCues: Cue[] | undefined;
  protected idx = -2;
  private loop = false;
  private shadow = false;
  private shadowDone = -1;
  private pausedByUs = false;
  protected requestedTr = false;
  private watchSecs = 0;
  private lastTick = 0;
  protected host: HTMLElement;
  protected root: ShadowRoot;
  private zh: HTMLElement;
  private note: HTMLElement;
  private tr: HTMLElement;
  protected controls: Controls;
  transcript: Transcript;
  /** Share of this video's words (running count) per status; 'new' = not in the list. */
  counts: Record<Status | 'new', number> = { fresh: 0, learning: 0, known: 0, new: 0 };
  protected fallbackTimer: ReturnType<typeof setTimeout> | undefined;
  private domObserver: MutationObserver | undefined;
  /** True when mirroring the site's on-screen subtitles (no track was captured). */
  protected live = false;
  private wasOn = false;
  private hoverArmed = false;
  private cssDone = false;
  private pendingCues: Cue[] | undefined;
  private shadowTimer: ReturnType<typeof setTimeout> | undefined;
  protected videoTitle = '';
  /** Gemini subtitles for videos without Chinese ones (YouTube only). */
  gemini: GeminiState = { state: 'idle' };
  /** The site's track list was read for this video. */
  protected tracksRead = false;

  /** The element our subtitles, panel and toast go in (the player). */
  protected abstract playerEl(): HTMLElement | null;
  /** The <video> playing. */
  protected abstract findVideo(): HTMLVideoElement | null;
  /** The site's own controls are showing (our line moves up out of their way). */
  protected abstract controlsShown(): boolean;
  /** Page CSS that hides the site's own subtitles while ours show (on <html class="cb-subs-on">). */
  protected abstract readonly nativeCss: string;
  /** The video's title, for the word's context and the watch log. */
  protected abstract pageTitle(): string;
  /** The video's address (no extra parameters), for the word's context and the watch log. */
  protected abstract shareUrl(): string;
  /** Ask the site for an English line (a track, or a translation of the Chinese one). */
  protected abstract requestTranslation(): void;
  /** Where the 中 switch and its panel go. */
  abstract placeControls(switchHost: HTMLElement, panelHost: HTMLElement): void;
  /** Mount the transcript; true when it went in a side column (not over the video), undefined when there is nowhere yet. */
  abstract placeTranscript(host: HTMLElement): boolean | undefined;
  /** The element holding the site's own on-screen subtitle text, for the live fallback. */
  protected abstract nativeTextRoot(): Element | null;
  /** The site's subtitle text showing now, inside nativeTextRoot(). */
  protected abstract nativeText(root: Element): string;

  constructor(popup: Popup) {
    this.popup = popup;
    this.host = document.createElement('div');
    this.host.dataset.cbOwn = '';
    this.host.hidden = true;
    this.root = this.host.attachShadow({ mode: __TEST__ ? 'open' : 'closed' });
    if (__TEST__) this.host.id = 'cb-subs';
    const style = document.createElement('style');
    style.textContent = css;
    const box = document.createElement('div');
    box.className = 'box';
    this.zh = document.createElement('div');
    this.zh.className = 'zh';
    this.note = document.createElement('div');
    this.note.className = 'note';
    this.tr = document.createElement('div');
    this.tr.className = 'tr';
    box.append(this.zh, this.note, this.tr);
    this.root.append(style, box);

    // Keep clicks away from the player (which would pause or go fullscreen).
    for (const t of ['click', 'mousedown', 'mouseup', 'dblclick', 'pointerdown', 'pointerup', 'touchstart']) {
      this.host.addEventListener(t, (e) => e.stopPropagation());
    }
    // Pause on real pointer movement over the subtitles, not when they slide under a resting cursor.
    box.addEventListener('mouseenter', () => (this.hoverArmed = true));
    box.addEventListener('mousemove', () => {
      if (!this.hoverArmed) return;
      this.hoverArmed = false;
      this.hoverPause(true);
    });
    box.addEventListener('mouseleave', () => this.hoverPause(false));
    this.zh.addEventListener('mouseover', (e) => this.onTokenHover(e));
    this.zh.addEventListener('mouseout', () => this.popup.hideSoon());
    this.zh.addEventListener('click', (e) => this.onTokenClick(e));
    this.popup.onHide(() => {
      this.clickStamped = '';
      this.shownAt = '';
      this.maybeResume();
    });
    this.controls = new Controls(this);
    this.transcript = new Transcript(this);
    state.onChange(() => {
      this.applyEnabled();
      this.renderLine(true);
    });
    onKeydown((e) => this.onKey(e));
    window.addEventListener('pagehide', () => this.flushWatch());
    new ResizeObserver(() => this.resize()).observe(document.documentElement);
    this.tick = this.tick.bind(this);
  }

  private videoEl: HTMLVideoElement | null = null;
  protected video(): HTMLVideoElement | null {
    if (this.videoEl?.isConnected) return this.videoEl;
    this.videoEl = this.findVideo();
    // The frame loop sleeps while nothing plays; these wake it.
    for (const ev of ['play', 'playing', 'seeked', 'loadeddata', 'ratechange']) this.videoEl?.addEventListener(ev, () => this.wake());
    return this.videoEl;
  }

  /** The video's position in the subtitles' time (seconds). */
  protected now(v: HTMLVideoElement): number {
    return v.currentTime;
  }
  /** Jump to a time in the subtitles' time (seconds). */
  protected seekVideo(t: number) {
    const v = this.video();
    if (v) v.currentTime = t;
  }
  protected pauseVideo() {
    this.video()?.pause();
  }
  protected playVideo() {
    void this.video()?.play();
  }

  /** Light on the browser: the per-frame loop runs only while a video with subtitles plays. */
  private ticking = false;
  protected wake() {
    if (this.ticking) return;
    this.ticking = true;
    this.lastTick = 0;
    requestAnimationFrame(this.tick);
  }

  /** While the frame loop sleeps (paused video), still follow the site's controls showing and hiding. */
  protected followControls() {
    if (!this.ticking) this.setLow(!this.controlsShown());
  }

  /** Our line drops when the site's controls hide; the switch may follow them (switchVisible). */
  private setLow(low: boolean) {
    if (this.host.classList.contains('low') === low) return;
    this.host.classList.toggle('low', low);
    this.controls.render();
  }

  /** Whether the 中 switch shows now (YouTube: always, it sits in the control bar). */
  switchVisible() {
    return true;
  }

  protected reset() {
    clearTimeout(this.fallbackTimer);
    this.tracksRead = false;
    this.domObserver?.disconnect();
    this.domObserver = undefined;
    this.live = false;
    this.src = undefined;
    this.cues = [];
    this.tokens = [];
    this.trans = [];
    this.notes = [];
    this.trCues = undefined;
    this.idx = -2;
    this.requestedTr = false;
    this.gemini = { state: 'idle' };
    this.counts = { fresh: 0, learning: 0, known: 0, new: 0 };
    this.clickStamped = '';
    this.pendingCues = undefined;
    clearTimeout(this.shadowTimer);
    this.loop = false;
    this.shadow = false;
    this.host.hidden = true;
    document.documentElement.classList.remove('cb-subs-on');
    this.transcript?.refresh();
  }

  /** What the panel says about subtitles: still looking, loading the Chinese track, none, or ready. */
  get captionState(): 'finding' | 'loading' | 'none' | 'ready' {
    if (this.cues.length) return 'ready';
    if (this.src) return 'loading';
    return this.tracksRead ? 'none' : 'finding';
  }

  /**
   * Fallback when no subtitle track was captured: read the text the site renders on screen
   * and show it as a single live line (no timing, no second line). Keeps lookup and coloring working.
   */
  protected startDomFallback() {
    const p = this.nativeTextRoot() ?? this.playerEl();
    if (!p || this.domObserver) return;
    this.live = true;
    let last = '';
    const read = async () => {
      const root = this.nativeTextRoot();
      const text = root ? this.nativeText(root).trim() : '';
      if (text === last || !this.live) return;
      last = text;
      if (!CJK.test(text)) return;
      const id = this.videoId;
      const split = splitNote(text);
      const [toks]: Token[][] = await browser.runtime.sendMessage({ type: 'segment', lines: [split.text] });
      if (this.videoId !== id || !this.live) return;
      this.cues = [{ start: 0, end: Number.MAX_SAFE_INTEGER, text: split.text }];
      this.tokens = [toks];
      this.notes = [split.note];
      this.trans = [];
      this.idx = -2;
      this.mount();
    };
    this.domObserver = new MutationObserver(() => void read());
    this.domObserver.observe(p, { subtree: true, childList: true, characterData: true });
    void read();
  }

  protected async setSource(raw: Cue[]) {
    if (this.live) {
      this.live = false;
      this.domObserver?.disconnect();
      this.domObserver = undefined;
    }
    const id = this.videoId;
    const split = raw.map((c) => splitNote(c.text));
    const cues = raw.map((c, i) => ({ ...c, text: split[i].text }));
    this.pendingCues = cues;
    const tokens: Token[][] = await browser.runtime.sendMessage({ type: 'segment', lines: cues.map((c) => c.text) });
    if (this.videoId !== id || this.pendingCues !== cues) return; // a newer track or video won
    this.cues = cues;
    this.tokens = tokens;
    this.notes = split.map((x) => x.note);
    this.idx = -2;
    this.videoTitle = this.pageTitle();
    if (this.trCues) this.trans = alignTranslation(this.cues, this.trCues);
    this.computeCoverage();
    this.mount();
    this.transcript.refresh();
    // Then the second line: the site's English if it has some, else our own translation.
    if (!this.requestedTr && !this.trCues && this.src) {
      this.requestedTr = true;
      this.requestTranslation();
      setTimeout(() => {
        if (this.trCues || this.videoId !== id || !this.cues.length || this.live) return;
        void this.translateFallback();
      }, 6000);
    }
  }

  protected async translateFallback() {
    const id = this.videoId;
    const cues = this.cues;
    const lines = cues.map((c) => c.text);
    const res: string[] | null = await browser.runtime.sendMessage({
      type: 'translate',
      lines,
      sl: this.src?.languageCode ?? 'zh-TW',
      tl: TRANS_LANG,
    });
    if (!res || this.videoId !== id || this.trCues || this.cues !== cues) return;
    this.trCues = this.cues.map((c, i) => ({ ...c, text: res[i] ?? '' }));
    this.trans = res;
    this.renderLine(true);
    this.transcript.refresh();
  }

  protected setTranslation(cues: Cue[]) {
    this.trCues = cues;
    if (this.cues.length) this.trans = alignTranslation(this.cues, cues);
    this.renderLine(true);
    this.transcript.refresh();
  }

  private computeCoverage() {
    const c = { fresh: 0, learning: 0, known: 0, new: 0 };
    for (const line of this.tokens)
      for (const t of line) {
        if (!t.word || !CJK.test(t.text)) continue;
        c[state.status(t.word) ?? 'new']++;
      }
    this.counts = c;
  }

  /** Known share of the running words, 0..1 (undefined without subtitles). */
  get coverage(): number | undefined {
    const c = this.counts;
    const total = c.fresh + c.learning + c.known + c.new;
    return total ? c.known / total : undefined;
  }

  get videoActive() {
    return !!this.videoId;
  }

  /** Gemini can make subtitles for this site's videos (YouTube). */
  get canGemini() {
    return false;
  }
  async transcribeWithGemini() {}
  async redoGemini() {}

  get hasSubs() {
    return this.cues.length > 0;
  }
  get trackName() {
    return this.src ? this.src.name || this.src.languageCode : '';
  }
  get hasTranslation() {
    return !!this.trCues;
  }
  get looping() {
    return this.loop;
  }
  get shadowing() {
    return this.shadow;
  }

  setRightInset(px: number) {
    this.host.style.right = px ? `${px}px` : '';
  }

  data() {
    return { cues: this.cues, tokens: this.tokens, trans: this.trans, notes: this.notes };
  }
  currentLine() {
    return this.idx;
  }
  get popupPinned() {
    return this.popup.pinned;
  }
  hideCardSoon() {
    this.popup.hideSoon();
  }
  seekTo(i: number) {
    const c = this.cues[i];
    if (!this.video() || !c) return;
    this.seekVideo(c.start + 0.01);
    this.shadowDone = -1;
  }

  toggleLoop() {
    this.loop = !this.loop;
    this.controls.render();
  }
  toggleShadow() {
    this.shadow = !this.shadow;
    this.shadowDone = -1;
    this.controls.render();
  }

  /** The player switch: our subtitles on or off (the site's own come back when off). */
  protected applyEnabled() {
    const on = state.settings.ytEnabled && this.cues.length > 0;
    this.host.hidden = !on;
    if (on) this.wake();
    this.host.classList.toggle('dark', state.settings.subStyle === 'dark');
    document.documentElement.classList.toggle('cb-subs-on', on);
    // Only when the subtitles are switched off: close a card opened from them.
    if (this.wasOn && !on && this.popup.src === this.site) this.popup.hide();
    this.wasOn = on;
    this.transcript?.setSuspended(!state.settings.ytEnabled);
  }

  protected mount() {
    const p = this.playerEl();
    if (!p) return;
    if (this.host.parentNode !== p) p.append(this.host);
    this.applyEnabled();
    this.controls.mount();
    if (!this.cssDone) {
      this.cssDone = true;
      void browser.runtime.sendMessage({ type: 'insertCSS', css: this.nativeCss });
    }
    this.resize();
  }

  protected resize() {
    const p = this.playerEl();
    if (!p) return;
    // Scale with the player as if it were 16:9: players are shorter for wide videos (2.39:1
    // films), and sizing by height alone made those subtitles tiny.
    const h = p.clientHeight || 480;
    const w = p.clientWidth || 854;
    const scale = Math.max(h / 720, w / 1280);
    const fs = Math.max(14, Math.min(60, state.settings.subFontSize * scale, h / 7));
    this.host.style.setProperty('--fs', `${fs}px`);
  }

  private tick(now: number) {
    const v = this.video();
    if (!this.cues.length || this.host.hidden || !v) {
      this.ticking = false;
      return;
    }
    if (this.live) {
      if (this.idx !== 0) {
        this.idx = 0;
        this.renderLine();
      }
      this.ticking = false;
      return;
    }
    // One more frame after a pause or seek updates the line; then sleep until the video plays.
    if (v.paused) this.ticking = false;
    else requestAnimationFrame(this.tick);
    const t = this.now(v);
    const dt = this.lastTick ? (now - this.lastTick) / 1000 : 0;
    this.lastTick = now;
    if (!v.paused && dt < 1) this.watchSecs += dt;

    this.setLow(!this.controlsShown());

    const cur = this.idx >= 0 ? this.cues[this.idx] : undefined;
    if (cur && t >= cur.end - 0.05 && t < cur.end + 0.5) {
      if (this.loop) {
        this.seekVideo(cur.start);
        return;
      }
      if (this.shadow && this.shadowDone !== this.idx && !v.paused) {
        this.shadowDone = this.idx;
        this.pauseVideo();
        const wait = Math.max(1.5, (cur.end - cur.start) * state.settings.shadowFactor);
        clearTimeout(this.shadowTimer);
        this.shadowTimer = setTimeout(() => {
          if (!this.shadow || !v.paused) return;
          // Reading a card or hovering the subtitles: resume when that ends instead.
          if (this.popup.visible || this.root.querySelector('.box:hover')) this.pausedByUs = true;
          else this.playVideo();
        }, wait * 1000);
        return;
      }
    }
    // Keep the line on screen while looping/shadowing pauses.
    const i = cueAt(this.cues, t);
    if (i !== this.idx && !(i < 0 && v.paused && this.idx >= 0)) {
      this.idx = i;
      this.renderLine();
    }
  }

  protected renderLine(force = false) {
    if (force) this.computeCoverage();
    const i = this.idx;
    const toks = i >= 0 ? this.tokens[i] : undefined;
    const s = state.settings;
    this.zh.replaceChildren();
    if (toks) {
      toks.forEach((t, k) => {
        const text = t.trad ?? t.text;
        if (!t.word && !CJK.test(t.text)) {
          this.zh.append(text);
          return;
        }
        const span = document.createElement('span');
        span.className = 'tok';
        span.dataset.k = String(k);
        const st = state.status(t.word);
        if (st) span.classList.add('st-' + st);
        if (s.pinyin && t.py) {
          const ruby = document.createElement('ruby');
          const rt = (txt: string) => {
            const el = document.createElement('rt');
            el.textContent = txt;
            return el;
          };
          const sylls = t.py.split(/\s+/).filter(Boolean);
          const chars = [...text];
          // 注音 goes over each character, as Taiwan writes it; pinyin over the whole word.
          if (s.pron === 'zhuyin' && sylls.length === chars.length) {
            ruby.classList.add('zy');
            chars.forEach((c, j) => ruby.append(c, rt(numberedToZhuyin(sylls[j]))));
          } else {
            if (s.pron === 'zhuyin') ruby.classList.add('zy');
            ruby.append(text, rt(s.pron === 'zhuyin' ? numberedToZhuyin(t.py) : numberedToMarked(t.py)));
          }
          span.append(ruby);
        } else span.textContent = text;
        this.zh.append(span);
      });
    }
    const note = i >= 0 ? this.notes[i] ?? '' : '';
    this.note.textContent = note;
    const tr = i >= 0 ? stripNote(this.trans[i] ?? '', note) : '';
    this.tr.textContent = s.translation === 'hide' ? '' : tr;
    this.tr.classList.toggle('blur', s.translation === 'blur');
    this.resize();
    this.controls.render();
    this.transcript.setActive(i);
  }

  private tokenAt(e: Event): { span: HTMLElement; tok: Token; line: number } | undefined {
    const span = (e.target as HTMLElement).closest?.('.tok') as HTMLElement | null;
    if (!span) return undefined;
    // Transcript words carry their line; subtitle words belong to the current line.
    const line = span.dataset.line != null ? Number(span.dataset.line) : this.idx;
    if (line < 0) return undefined;
    const tok = this.tokens[line]?.[Number(span.dataset.k)];
    return tok ? { span, tok, line } : undefined;
  }

  private showSeq = 0;
  /** The subtitle or transcript word whose card is open ("sub:line:k"). */
  private shownAt = '';
  /** Word just stamped Fresh by a click (a second click undoes only that). */
  private clickStamped = '';

  /** Open the card for a word span (subtitles or transcript). */
  async showFor(e: Event, pinned: boolean) {
    // Words crossed on the way from a word to its card don't take the card over.
    if (!pinned && e instanceof MouseEvent && this.popup.visible && this.popup.inBridge(e.clientX, e.clientY)) return;
    const seq = ++this.showSeq;
    const hit = this.tokenAt(e);
    if (!hit) return;
    const { span, tok, line } = hit;
    // Moving within the word showing now (its characters, its pinyin) changes nothing:
    // re-opening it would move the card and restart its clock.
    const at = `${span.dataset.line ?? 'sub'}:${line}:${span.dataset.k}`;
    if (!pinned && this.popup.visible && !this.popup.pinned && this.popup.src === this.site && this.shownAt === at) {
      this.popup.cancelHide();
      return;
    }
    this.shownAt = at;
    // Look up from this token onward so longer words still show as tabs.
    const rest = this.tokens[line].slice(Number(span.dataset.k)).map((t) => t.text).join('');
    let matches = await lookupText(rest);
    if (seq !== this.showSeq) return;
    // Put the segmenter's choice first.
    const own = matches.findIndex((m) => m.text === tok.text);
    if (own > 0) matches = [matches[own], ...matches.filter((_, i) => i !== own)];
    if (!matches.length) return;
    (span.getRootNode() as ParentNode).querySelectorAll('.tok.active').forEach((el) => el.classList.remove('active'));
    span.classList.add('active');
    const cue = this.cues[line];
    const trLine = stripNote(this.trans[line] ?? '', this.notes[line] ?? '');
    const ctx: Context = {
      text: cue.text + (trLine ? ` — ${trLine}` : ''),
      url: this.shareUrl(),
      title: this.pageTitle(),
      t: this.live ? undefined : Math.floor(cue.start),
      at: Date.now(),
      src: this.site,
    };
    const cursor = e instanceof MouseEvent ? { x: e.clientX, y: e.clientY } : undefined;
    await this.popup.show({
      matches,
      rect: span.getBoundingClientRect(),
      cursor,
      src: this.site,
      ctx,
      pinned,
    });
    const stamp = state.settings.clickStamp;
    if (pinned && stamp !== 'off') {
      // Click a new word: stamped (Fresh unless you chose another pile). Click it again: back to untracked.
      const w = matches[0].word;
      const st = state.status(w);
      if (!st) {
        this.popup.setStatus(stamp, false);
        this.clickStamped = w;
      } else if (st === stamp && this.clickStamped === w) {
        this.popup.setStatus(null, false);
        this.clickStamped = '';
      }
    }
  }

  private onTokenHover(e: Event) {
    if (this.popup.pinned) return;
    void this.showFor(e, false);
  }

  private onTokenClick(e: Event) {
    void this.showFor(e, true);
  }

  private hoverPause(enter: boolean) {
    const v = this.video();
    if (!v || !state.settings.pauseOnHover) return;
    if (enter) {
      if (!v.paused) {
        this.pauseVideo();
        this.pausedByUs = true;
      }
    } else {
      setTimeout(() => this.maybeResume(), 250);
    }
  }

  private maybeResume() {
    const v = this.video();
    if (!v || !this.pausedByUs) return;
    if (this.popup.visible) return; // reading the card; resume when it closes
    const overBox = this.root.querySelector('.box:hover');
    if (overBox) return;
    this.pausedByUs = false;
    this.playVideo();
  }

  seekLine(delta: number) {
    const v = this.video();
    if (!v || !this.cues.length) return;
    const base = this.idx >= 0 ? this.idx : cueBefore(this.cues, this.now(v));
    const j = Math.max(0, Math.min(this.cues.length - 1, base + delta));
    this.seekVideo(this.cues[j].start + 0.01);
    this.shadowDone = -1;
    if (delta === 0 && v.paused) this.playVideo();
  }

  private onKey(e: KeyboardEvent) {
    if (this.popup.editKey(e)) return;
    if (this.popup.visible && cardTakes(e, this.popup.age(), this.popup.isHovered) && this.popup.handleKey(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (isTyping(e)) return;
    // Shift+P / Shift+N etc. stay the site's.
    if (!state.settings.ytEnabled || !this.cues.length || this.live || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const s = state.settings;
    const action = actionFor(s, e, 'yt');
    switch (action) {
      case 'prev':
        this.seekLine(-1);
        break;
      case 'replay':
        this.seekLine(0);
        break;
      case 'next':
        this.seekLine(1);
        break;
      case 'loop':
        this.toggleLoop();
        break;
      case 'shadow':
        this.toggleShadow();
        break;
      case 'transcript':
        this.transcript.toggle();
        break;
      case 'pinyin':
        void browser.runtime.sendMessage({ type: 'saveSettings', settings: { pinyin: !s.pinyin } });
        break;
      case 'english': {
        const next = TRANSLATION_MODES[(TRANSLATION_MODES.indexOf(s.translation) + 1) % 3];
        void browser.runtime.sendMessage({ type: 'saveSettings', settings: { translation: next } });
        break;
      }
      default:
        return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    this.controls.flash(action);
  }

  protected flushWatch() {
    if (this.watchSecs > 30 && this.videoId) {
      void browser.runtime.sendMessage({
        type: 'watch',
        url: this.shareUrl(),
        title: this.videoTitle,
        secs: Math.round(this.watchSecs),
        coverage: this.coverage,
        lang: this.src?.languageCode,
      });
    }
    this.watchSecs = 0;
  }
}

export function withoutNotes(cues: Cue[]): Cue[] {
  return cues.map((c) => ({ ...c, text: splitNote(c.text).text }));
}

export function sameCues(a: Cue[], b: Cue[]) {
  return a.length === b.length && a[0]?.text === b[0]?.text && a[a.length - 1]?.text === b[b.length - 1]?.text;
}
