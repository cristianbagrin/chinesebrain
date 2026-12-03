import { TRANS_LANG } from '../shared/types.ts';
import type { Popup } from '../content/popup.ts';
import { state } from '../content/state.ts';
import { parseTimedText, pickChinese, pickTranslation, urlInfo, type Cue, type TrackInfo } from './captions.ts';
import type { GeminiLine, TranscribeResult } from '../background/gemini.ts';
import { VideoSubs, sameCues, withoutNotes } from '../subs/base.ts';
import { pagePlayer } from '../platform/yt-player.ts';

declare function cloneInto<T>(obj: T, target: object, opts?: { cloneFunctions?: boolean }): T;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Player = any;

/** Dual subtitles on youtube.com/watch, built from the caption tracks the player downloads. */
export class YouTubeSubs extends VideoSubs {
  readonly site = 'yt' as const;
  protected readonly nativeCss = 'html.cb-subs-on .ytp-caption-window-container{display:none!important}';
  private tracks: TrackInfo[] = [];
  protected declare src: TrackInfo | undefined;
  private checkedGemini = false;
  private kickTimers: ReturnType<typeof setTimeout>[] = [];

  constructor(popup: Popup) {
    super(popup);
    browser.runtime.onMessage.addListener((msg: { type: string; url?: string; body?: string }) => {
      if (msg.type === 'ytCaptions' && msg.url && msg.body) void this.onBody(msg.url, msg.body);
      if (msg.type === 'geminiProgress') this.onGeminiProgress(msg as unknown as Parameters<YouTubeSubs['onGeminiProgress']>[0]);
    });
    document.addEventListener('yt-navigate-finish', () => this.checkVideo());
    setInterval(() => this.checkVideo(), 1000);
    this.checkVideo();
    this.wake();
  }

  private player(): Player | undefined {
    if (__CHROME__) return pagePlayer(); // Chrome: through the page hook (src/platform/yt-hook.ts)
    const el = document.getElementById('movie_player') as (HTMLElement & { wrappedJSObject?: Player }) | null;
    return el?.wrappedJSObject ?? el ?? undefined;
  }

  protected playerEl() {
    return document.getElementById('movie_player');
  }
  protected findVideo() {
    return document.querySelector<HTMLVideoElement>('#movie_player video');
  }
  protected controlsShown() {
    return !this.playerEl()?.classList.contains('ytp-autohide');
  }
  protected pageTitle() {
    return document.title.replace(/ - YouTube$/, '');
  }
  protected shareUrl() {
    return `https://www.youtube.com/watch?v=${this.videoId}`;
  }
  protected nativeTextRoot() {
    return this.playerEl();
  }
  protected nativeText(root: Element) {
    return [...root.querySelectorAll('.ytp-caption-segment')].map((s) => s.textContent ?? '').join(' ');
  }

  placeControls(switchHost: HTMLElement, panelHost: HTMLElement) {
    const player = this.playerEl();
    // Newer player layouts split the right-hand controls in two; older ones have one group.
    const right = player?.querySelector('.ytp-right-controls-left') ?? player?.querySelector('.ytp-right-controls');
    if (right && switchHost.parentNode !== right) right.prepend(switchHost);
    if (player && panelHost.parentNode !== player) player.append(panelHost);
  }

  /** In YouTube's side column when it is visible, otherwise inside the player. */
  placeTranscript(host: HTMLElement) {
    const flexy = document.querySelector('ytd-watch-flexy');
    const wide = !!document.fullscreenElement || flexy?.hasAttribute('theater') || flexy?.hasAttribute('fullscreen');
    const side = document.querySelector('#secondary-inner, #secondary') as HTMLElement | null;
    const player = this.playerEl();
    const inSide = !wide && !!side && side.offsetWidth > 0;
    const parent = inSide ? side : player;
    if (!parent) return undefined;
    host.classList.toggle('side', inSide);
    host.classList.toggle('over', !inSide);
    host.style.height = inSide ? `${Math.max(360, player?.clientHeight ?? 480)}px` : '';
    if (host.parentNode !== parent) (inSide ? parent.prepend(host) : parent.append(host));
    return inSide;
  }

  private currentId(): string {
    if (location.pathname !== '/watch') return '';
    return new URLSearchParams(location.search).get('v') ?? '';
  }

  private checkVideo() {
    const id = this.currentId();
    this.followControls();
    if (id === this.videoId) {
      if (id && !this.src) this.findTracks();
      // YouTube builds (and rebuilds) its control bar on its own schedule: keep the switch in it.
      if (id) this.controls.mount();
      return;
    }
    this.flushWatch();
    this.videoId = id;
    this.reset();
    if (id) {
      state.loadStatuses();
      this.findTracks();
      // Captions may have been fetched before this script was ready.
      void browser.runtime.sendMessage({ type: 'ytCached' }).then((list: { url: string; body: string }[]) => {
        for (const item of list) void this.onBody(item.url, item.body);
      });
    }
  }

  protected reset() {
    this.kickTimers.forEach(clearTimeout);
    this.kickTimers = [];
    this.tracks = [];
    this.checkedGemini = false;
    super.reset();
  }

  private findTracks() {
    const p = this.player();
    if (!p?.getPlayerResponse) return;
    let resp;
    try {
      resp = p.getPlayerResponse();
    } catch {
      return;
    }
    if (!resp || resp.videoDetails?.videoId !== this.videoId) return;
    const list = resp.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    this.tracks = [...list].map((t: Record<string, unknown>) => ({
      languageCode: String(t.languageCode),
      kind: t.kind ? String(t.kind) : undefined,
      name: String((t.name as { simpleText?: string })?.simpleText ?? (t.name as { runs?: { text: string }[] })?.runs?.[0]?.text ?? t.languageCode),
      vssId: t.vssId ? String(t.vssId) : undefined,
      isTranslatable: !!t.isTranslatable,
    }));
    this.tracksRead = true;
    const zh = pickChinese(this.tracks);
    if (!zh) {
      this.controls.mount();
      // A transcript made with Gemini earlier for this video is reused, never re-requested.
      if (!this.checkedGemini) {
        this.checkedGemini = true;
        const id = this.videoId;
        void browser.runtime.sendMessage({ type: 'geminiCached', videoId: id }).then((c: GeminiLine[] | { lines: GeminiLine[]; translated: boolean } | null) => {
          if (!c || this.videoId !== id || this.cues.length) return;
          if (Array.isArray(c)) this.applyGemini(c, false);
          else this.applyGemini(c.lines, c.translated);
        });
      }
      return;
    }
    this.src = zh;
    const id = this.videoId;
    // The player ignores a track request while its captions module is still starting, and
    // nothing asked again: captions only came after toggling YouTube's CC by hand. So ask a
    // few times; from the third try, restart the captions module first (what the CC toggle does).
    this.kickTimers.forEach(clearTimeout);
    this.kickTimers = [0, 1000, 2000, 3200, 5000, 8000, 12000].map((ms, k) =>
      setTimeout(() => {
        if (this.videoId !== id || this.cues.length || this.src !== zh) return;
        if (k < 2) return this.setTrack(zh);
        this.restartCaptions();
        setTimeout(() => this.videoId === id && !this.cues.length && this.setTrack(zh), 600);
      }, ms),
    );
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = setTimeout(() => {
      if (!this.cues.length && this.videoId === id) this.startDomFallback();
    }, 9000);
  }

  /** Like switching YouTube's CC off and on: reload the player's captions module. */
  private restartCaptions() {
    const p = this.player();
    try {
      p?.unloadModule?.('captions');
      p?.loadModule?.('captions');
    } catch {
      /* not this player version */
    }
  }

  /** Ask the player to show a track; it downloads it and we capture the body. */
  private setTrack(track: TrackInfo, tlang?: string) {
    const p = this.player();
    if (!p) return;
    try {
      p.loadModule?.('captions');
      const list: Record<string, unknown>[] = p.getOption?.('captions', 'tracklist') ?? [];
      const native = [...list].find((t) => t.languageCode === track.languageCode && (t.kind ?? '') === (track.kind ?? ''));
      const obj: Record<string, unknown> = native ? { ...native } : { languageCode: track.languageCode, kind: track.kind ?? '' };
      if (tlang) obj.translationLanguage = { languageCode: tlang, languageName: tlang };
      p.setOption('captions', 'track', typeof cloneInto === 'function' ? cloneInto(obj, window) : obj);
    } catch (e) {
      console.warn('[chinese-brain] setTrack', e);
    }
  }

  private async onBody(url: string, body: string) {
    const info = urlInfo(url);
    if (info.v && info.v !== this.videoId) return;
    let cues: Cue[];
    try {
      cues = parseTimedText(body);
    } catch {
      return;
    }
    if (!cues.length) return;
    const want = TRANS_LANG;
    const isZh = /^zh/i.test(info.lang);
    if (info.tlang) {
      if (info.tlang.split('-')[0] === want) this.setTranslation(cues);
      return;
    }
    if (isZh) {
      if (this.src && this.src.languageCode !== info.lang && this.cues.length) return;
      if (sameCues(withoutNotes(cues), this.cues)) return;
      if (!this.src) this.src = { languageCode: info.lang, kind: info.kind || undefined, name: info.lang };
      await this.setSource(cues);
      return;
    }
    if (info.lang.split('-')[0] === want) this.setTranslation(cues);
  }

  /** A real English track if there is one, else YouTube's auto-translation. */
  protected requestTranslation() {
    const manual = pickTranslation(this.tracks, TRANS_LANG);
    setTimeout(() => {
      if (manual) this.setTrack(manual);
      else if (this.src?.isTranslatable !== false) this.setTrack(this.src!, TRANS_LANG);
      // Put the player back on the Chinese track afterwards.
      setTimeout(() => this.src && this.setTrack(this.src), 2500);
    }, 300);
  }

  get canGemini() {
    return true;
  }

  /** Opt-in, per video: subtitles from Gemini with the user's key (translated into Mandarin if the video isn't). */
  async transcribeWithGemini() {
    const id = this.videoId;
    this.gemini = { state: 'working', done: 0, total: 0 };
    this.controls.render();
    const res: TranscribeResult & { error?: string } = await browser.runtime.sendMessage({
      type: 'gemini',
      videoId: id,
      duration: this.video()?.duration,
    });
    if (this.videoId !== id) return;
    if (res.lines?.length) this.applyGemini(res.lines, res.translated);
    this.gemini = res.error ? { state: 'error', error: res.error } : { state: 'idle' };
    this.controls.render();
  }

  /** Throw away this video's saved Gemini subtitles and make new ones. */
  async redoGemini() {
    await browser.runtime.sendMessage({ type: 'geminiForget', videoId: this.videoId });
    await this.transcribeWithGemini();
  }

  /** Parts of a long video arrive one by one: show them as they come. */
  private onGeminiProgress(p: { videoId: string; done: number; total: number; lines: GeminiLine[]; pct?: number }) {
    if (p.videoId !== this.videoId || this.gemini.state !== 'working') return;
    this.gemini = { state: 'working', done: p.done, total: p.total, pct: p.pct };
    if (p.lines.length && p.lines.length !== this.cues.length) this.applyGemini(p.lines, false);
    this.controls.render();
  }

  private applyGemini(lines: GeminiLine[], translated: boolean) {
    this.src = { languageCode: 'zh-TW', name: translated ? 'Gemini (translated)' : 'Gemini transcript' };
    this.requestedTr = true;
    this.trCues = lines.map((l) => ({ start: l.start, end: l.end, text: l.en }));
    this.trans = lines.map((l) => l.en);
    void this.setSource(lines.map((l) => ({ start: l.start, end: l.end, text: l.zh })));
  }
}
