/**
 * Netflix's subtitle tracks, from the playback manifest its player (Cadmium) downloads and
 * decrypts for each title. Pure code: the page hook (src/platform/nf-hook.ts) and the content
 * script both use it, and the tests run it on manifest-shaped data.
 *
 * In the manifest, `timedtexttracks` lists every subtitle track:
 *   { language: 'zh-Hant', languageDescription: '中文（繁體）', rawTrackType: 'subtitles',
 *     isNoneTrack, isForcedNarrative, new_track_id: 'T:…', ttDownloadables: {
 *       'webvtt-lssdh-ios8': { urls: [{ url, cdn_id }] }   (newer)
 *       'dfxp-ls-sdh': { downloadUrls: { <cdn id>: url } } (older) … } }
 * Image subtitles ('nflx-cmisc') can't be read and are skipped. A track Netflix hasn't
 * "hydrated" yet comes without URLs; choosing it in the player makes Netflix fetch them.
 */

export interface NfTrack {
  /** The player's id for the track (to switch to it). */
  id: string;
  lang: string;
  name: string;
  /** 'subtitles' or 'closedcaptions'. */
  kind: string;
  forced: boolean;
  /** Text formats Netflix offers for it: profile → address. */
  urls: Record<string, string>;
}

export interface NfManifest {
  movieId: string;
  tracks: NfTrack[];
}

/** Text profiles, most convenient first. */
export const TEXT_PROFILES = ['webvtt-lssdh-ios8', 'dfxp-ls-sdh', 'simplesdh', 'imsc1.1'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object';

/** The subtitle tracks in a parsed manifest (or undefined when it isn't one). */
export function tracksFromManifest(data: unknown): NfManifest | undefined {
  if (!isObj(data)) return undefined;
  const r = isObj(data.result) ? data.result : data;
  const list = r.timedtexttracks;
  if (!Array.isArray(list)) return undefined;
  const movieId = r.movieId;
  const tracks: NfTrack[] = [];
  for (const t of list) {
    if (!isObj(t) || t.isNoneTrack || typeof t.language !== 'string') continue;
    const urls: Record<string, string> = {};
    const dl = isObj(t.ttDownloadables) ? t.ttDownloadables : {};
    for (const [profile, d] of Object.entries(dl)) {
      if (!TEXT_PROFILES.includes(profile) || !isObj(d) || d.isImage) continue;
      const first = Array.isArray(d.urls) ? d.urls.find((u) => isObj(u) && typeof u.url === 'string') : undefined;
      const url = isObj(first) ? first.url : isObj(d.downloadUrls) ? Object.values(d.downloadUrls).find((u) => typeof u === 'string') : undefined;
      if (typeof url === 'string') urls[profile] = url;
    }
    tracks.push({
      id: String(t.new_track_id ?? t.id ?? ''),
      lang: t.language,
      name: typeof t.languageDescription === 'string' ? t.languageDescription : t.language,
      kind: typeof t.rawTrackType === 'string' ? t.rawTrackType : 'subtitles',
      forced: !!t.isForcedNarrative,
      urls,
    });
  }
  return { movieId: movieId == null ? '' : String(movieId), tracks };
}

/**
 * Before the player sends its manifest request: ask for text subtitles in every format we read
 * (some titles otherwise come with picture subtitles only) and for every subtitle language,
 * not only the few Netflix lists for your country (Chinese is often among those left out).
 * Returns true when it changed the request.
 */
export function widenManifestRequest(value: unknown): boolean {
  if (!isObj(value) || typeof value.url !== 'string' || !/manifest/i.test(value.url)) return false;
  let changed = false;
  for (const v of [value, ...Object.values(value)]) {
    if (!isObj(v)) continue;
    if (Array.isArray(v.profiles) && v.profiles.every((p) => typeof p === 'string')) {
      for (const p of TEXT_PROFILES)
        if (!v.profiles.includes(p)) {
          v.profiles.push(p);
          changed = true;
        }
    }
    if (v.showAllSubDubTracks === false) {
      v.showAllSubDubTracks = true;
      changed = true;
    }
  }
  return changed;
}

/** Chinese written forms, best first: Traditional (Taiwan), then generic, Simplified, Hong Kong, Cantonese. */
const ZH_ORDER = ['zh-hant', 'zh-tw', 'zh', 'cmn', 'zh-hans', 'zh-cn', 'zh-sg', 'zh-hk', 'yue'];

function langRank(lang: string): number {
  const l = lang.toLowerCase();
  const i = ZH_ORDER.findIndex((c) => l === c || l.startsWith(`${c}-`));
  return i < 0 ? -1 : i;
}

/** The best Chinese subtitle track: Traditional first, real subtitles before closed captions, never a forced one. */
export function pickChinese(tracks: NfTrack[]): NfTrack | undefined {
  const score = (t: NfTrack) => langRank(t.lang) * 10 + (t.kind === 'subtitles' ? 0 : 5) + (Object.keys(t.urls).length ? 0 : 1);
  return tracks.filter((t) => !t.forced && langRank(t.lang) >= 0).sort((a, b) => score(a) - score(b))[0];
}

/** The second line's track (English): subtitles before closed captions, only one we can download. */
export function pickTranslation(tracks: NfTrack[], lang: string): NfTrack | undefined {
  const ok = tracks.filter((t) => !t.forced && t.lang.toLowerCase().split('-')[0] === lang && Object.keys(t.urls).length);
  return ok.find((t) => t.kind === 'subtitles') ?? ok[0];
}

/** The address to download a track from, in the most convenient text format. */
export function subtitleUrl(t: NfTrack): string | undefined {
  for (const p of TEXT_PROFILES) if (t.urls[p]) return t.urls[p];
  return undefined;
}

/** Netflix's subtitle files come from its own CDN (Open Connect); the background fetches nothing else. */
export function isSubtitleHost(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /(^|\.)(nflxvideo\.net|nflxso\.net|nflxext\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

/** The title id in a Netflix player address (/watch/81234567), or ''. */
export function watchId(path: string): string {
  return /^\/watch\/(\d+)/.exec(path)?.[1] ?? '';
}
