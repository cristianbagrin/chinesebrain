import { TRANS_LANG } from '../shared/types.ts';
import type { Popup } from '../content/popup.ts';
import { state } from '../content/state.ts';
import { parseTimedText } from '../subs/cues.ts';
import { VideoSubs } from '../subs/base.ts';
import { NF_TAG } from '../platform/nf-bridge.ts';
import { nfCall } from './player.ts';
import { pickChinese, pickTranslation, subtitleUrl, watchId, type NfManifest, type NfTrack } from './tracks.ts';

/**
 * Our subtitles on netflix.com/watch/<id>. The tracks come from the title's playback manifest
 * (copied by the page hook, src/platform/nf-hook.ts); the background downloads the Chinese and
 * English files from Netflix's CDN. Netflix is a single-page app: the title is followed from
 * the address (checked every second) and its manifest, never from page loads.
 */
export class NetflixSubs extends VideoSubs {
  readonly site = 'nf' as const;
  // Hidden, not removed: the live fallback still reads the text Netflix writes there.
  protected readonly nativeCss =
    'html.cb-subs-on .player-timedtext,html.cb-subs-on .image-based-timed-text{visibility:hidden!important}';
  private manifests = new Map<string, NfManifest>();
  /** Subtitle files asked for (by address), so each is downloaded once. */
  private fetched = new Set<string>();
  private askedTrack = false;
  /** Netflix's position minus the <video>'s (seconds); 0 unless they really differ. */
  private offset = 0;
  private lastMove = 0;
  private title = '';
  private barReadAt = 0;
  private shownVal = true;

  constructor(popup: Popup) {
    super(popup);
    window.addEventListener('message', (e) => {
      if (e.source !== window || e.origin !== location.origin) return;
      const d = e.data as Record<string, unknown> | null;
      if (!d || typeof d !== 'object' || d[NF_TAG] !== 1 || typeof d.manifest !== 'string') return;
      let m: unknown;
      try {
        m = JSON.parse(d.manifest);
      } catch {
        return;
      }
      if (isManifest(m)) this.addManifest(m);
    });
    document.addEventListener('mousemove', () => (this.lastMove = Date.now()), { capture: true, passive: true });
    setInterval(() => this.checkVideo(), 1000);
    this.checkVideo();
    this.wake();
  }

  protected playerEl() {
    return (
      document.querySelector<HTMLElement>('.watch-video--player-view') ??
      document.querySelector<HTMLElement>('[data-uia="player"]') ??
      document.querySelector<HTMLElement>('.watch-video') ??
      this.findVideo()?.parentElement ??
      null
    );
  }
  protected findVideo() {
    return document.querySelector<HTMLVideoElement>('.watch-video video') ?? document.querySelector<HTMLVideoElement>('video');
  }

  /** Netflix's control bar is on screen (it shows while the mouse moves). Read at most four times a second. */
  protected controlsShown() {
    const now = Date.now();
    if (now - this.barReadAt < 250) return this.shownVal;
    this.barReadAt = now;
    const bar = document.querySelector('[data-uia="controls-standard"], .watch-video--bottom-controls-container');
    if (bar) {
      const r = bar.getBoundingClientRect();
      const cs = getComputedStyle(bar);
      this.shownVal = r.height > 0 && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
    } else this.shownVal = now - this.lastMove < 3000; // Netflix changed its markup: go by the mouse
    return this.shownVal;
  }

  /** Our switch shows with Netflix's controls (or while its panel is open), not over the film. */
  switchVisible() {
    return this.controlsShown() || this.controls.panelOpen;
  }

  protected pageTitle() {
    // The title shows in the player while its controls do: "Show S1:E2 Episode".
    const el = document.querySelector('[data-uia="video-title"]');
    const parts = el ? [...el.children].map((c) => c.textContent?.trim() ?? '').filter(Boolean) : [];
    const t = parts.length ? parts.join(' · ') : el?.textContent?.trim() ?? '';
    if (t) this.title = t;
    return this.title || document.title;
  }
  protected shareUrl() {
    return `https://www.netflix.com/watch/${this.videoId}`;
  }
  protected nativeTextRoot() {
    return document.querySelector('.player-timedtext');
  }
  protected nativeText(root: Element) {
    const boxes = [...root.querySelectorAll('.player-timedtext-text-container')];
    return (boxes.length ? boxes.map((b) => b.textContent ?? '').join(' ') : root.textContent ?? '').replace(/\s+/g, ' ');
  }

  placeControls(switchHost: HTMLElement, panelHost: HTMLElement) {
    const player = this.playerEl();
    if (!player) return;
    if (switchHost.parentNode !== player) player.append(switchHost);
    if (panelHost.parentNode !== player) player.append(panelHost);
  }

  /** Always over the player, on the right (Netflix has no side column). */
  placeTranscript(host: HTMLElement) {
    const player = this.playerEl();
    if (!player) return undefined;
    host.classList.add('over', 'nf');
    host.classList.remove('side');
    if (host.parentNode !== player) player.append(host);
    return false;
  }

  /** Netflix's own position when it differs from the <video>'s (it can, with how Netflix streams). */
  protected now(v: HTMLVideoElement) {
    return v.currentTime + this.offset;
  }

  private syncClock() {
    const v = this.video();
    const r = nfCall('time');
    if (!v || !r.ok || typeof r.value !== 'number' || !Number.isFinite(r.value)) return;
    const off = r.value / 1000 - v.currentTime;
    // Netflix's clock moves in steps; only a real difference counts.
    this.offset = Math.abs(off) > 0.5 && Math.abs(off) < 6 * 3600 ? off : 0;
  }

  /** Netflix's player seeks; setting video.currentTime would break it (error M7375). */
  protected seekVideo(t: number) {
    nfCall('seek', Math.max(0, Math.round(t * 1000)));
    this.wake();
  }
  protected pauseVideo() {
    if (!nfCall('pause').ok) this.video()?.pause();
  }
  protected playVideo() {
    if (!nfCall('play').ok) void this.video()?.play();
  }

  protected mount() {
    this.host.classList.add('nf');
    super.mount();
  }

  private checkVideo() {
    const id = watchId(location.pathname);
    this.followControls();
    if (id === this.videoId) {
      if (!id) return;
      this.syncClock();
      if (!this.cues.length || this.live) this.findTracks();
      this.controls.mount();
      // Netflix rebuilds its player between episodes: put the line back in.
      if (this.cues.length && this.host.parentNode !== this.playerEl()) this.mount();
      return;
    }
    this.flushWatch();
    this.videoId = id;
    this.reset();
    if (!id) return;
    state.loadStatuses();
    // Manifests that came before this script was listening.
    const r = nfCall('manifests');
    if (r.ok && Array.isArray(r.value)) for (const m of r.value) if (isManifest(m)) this.addManifest(m);
    this.findTracks();
    clearTimeout(this.fallbackTimer);
    this.fallbackTimer = setTimeout(() => {
      if (!this.cues.length && this.videoId === id) this.startDomFallback();
    }, 12000);
  }

  protected reset() {
    this.askedTrack = false;
    this.fetched.clear();
    this.offset = 0;
    this.title = '';
    super.reset();
  }

  private addManifest(m: NfManifest) {
    if (!m.movieId) return;
    this.manifests.delete(m.movieId);
    this.manifests.set(m.movieId, m);
    if (this.manifests.size > 12) this.manifests.delete(this.manifests.keys().next().value!);
    if (!this.videoId) return;
    if (!this.cues.length || this.live) this.findTracks();
    else if (!this.trCues) void this.fetchEnglish();
  }

  /** This title's manifest: by the id in the address, else the one Netflix's player says it plays. */
  private manifest(): NfManifest | undefined {
    const byUrl = this.manifests.get(this.videoId);
    if (byUrl) return byUrl;
    const r = nfCall('movieId');
    return r.ok && r.value != null ? this.manifests.get(String(r.value)) : undefined;
  }

  private findTracks() {
    const m = this.manifest();
    if (!m) return; // still looking
    this.tracksRead = true;
    const zh = pickChinese(m.tracks);
    if (!zh) {
      this.controls.mount();
      return;
    }
    this.src = { languageCode: zh.lang, name: zh.name };
    const url = subtitleUrl(zh);
    if (!url) {
      // Netflix sends a track's addresses once it is chosen: choose it (its own subtitles stay hidden under ours).
      if (!this.askedTrack) {
        this.askedTrack = true;
        nfCall('setTextTrack', zh.id, zh.lang);
      }
      return;
    }
    void this.load(zh, url, (cues) => this.setSource(cues));
  }

  private async fetchEnglish() {
    const m = this.manifest();
    const en = m && pickTranslation(m.tracks, TRANS_LANG);
    const url = en && subtitleUrl(en);
    if (en && url) await this.load(en, url, (cues) => this.setTranslation(cues));
  }

  /** Download a subtitle file once, through the background (it fetches only Netflix's CDN). */
  private async load(track: NfTrack, url: string, use: (cues: ReturnType<typeof parseTimedText>) => unknown) {
    if (this.fetched.has(url)) return;
    this.fetched.add(url);
    const id = this.videoId;
    const body: string | null = await browser.runtime.sendMessage({ type: 'nfSubs', url });
    if (this.videoId !== id || !body) return;
    let cues;
    try {
      cues = parseTimedText(body);
    } catch {
      return;
    }
    if (!cues.length) return console.warn('[chinese-brain] Netflix subtitles: nothing in', track.lang);
    await use(cues);
  }

  protected requestTranslation() {
    void this.fetchEnglish();
  }
}

function isManifest(v: unknown): v is NfManifest {
  const m = v as NfManifest;
  return (
    !!m &&
    typeof m === 'object' &&
    typeof m.movieId === 'string' &&
    Array.isArray(m.tracks) &&
    m.tracks.every((t) => t && typeof t.lang === 'string' && typeof t.id === 'string' && t.urls && typeof t.urls === 'object')
  );
}
