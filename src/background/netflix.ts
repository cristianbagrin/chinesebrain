import { isSubtitleHost } from '../netflix/tracks.ts';

declare const __TEST__: boolean;

/**
 * A Netflix subtitle file (TTML or WebVTT text), downloaded the way the player itself does: the
 * address comes from the title's manifest and carries its own signature, so no cookies go with
 * it. Only Netflix's CDN is fetched, so a page can't use this to make the extension fetch
 * anything else. Null when it fails.
 */
export async function fetchNetflixSubs(url: string): Promise<string | null> {
  if (!isSubtitleHost(url) && !(__TEST__ && /^http:\/\/127\.0\.0\.1:\d+\/nf-subs\//.test(url))) return null;
  try {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) return null;
    const body = new TextDecoder('utf-8').decode(await res.arrayBuffer());
    return body.length < 5_000_000 ? body : null;
  } catch (e) {
    console.warn('[chinese-brain] Netflix subtitles download failed', e);
    return null;
  }
}
