/**
 * Netflix, both browsers: runs in the page's own JavaScript world (manifest `world: "MAIN"`)
 * at document_start, before Netflix's scripts.
 *
 * - Netflix's player decrypts each title's playback manifest and reads it with JSON.parse; a
 *   wrapper copies the subtitle tracks out of it (src/netflix/tracks.ts) and posts them to the
 *   content script. Text only: no video or audio is touched, so DRM is no concern.
 * - The manifest request is written with JSON.stringify; a wrapper asks it for text subtitle
 *   formats and every subtitle language (widenManifestRequest).
 * - It answers the content script's player calls (time, seek, play, pause, switch subtitle
 *   track) through Netflix's own player API: setting video.currentTime breaks Netflix's
 *   player (error M7375), so seeking must go through it. A CustomEvent on `document` asks, the
 *   answer comes back synchronously in another one.
 *
 * Every wrapper passes its call through untouched and swallows its own errors.
 */
import { NF_CALL, NF_METHODS, NF_REPLY, NF_TAG, type NfMethod } from './nf-bridge.ts';
import { tracksFromManifest, widenManifestRequest, type NfManifest } from '../netflix/tracks.ts';

const w = window as Window & { [NF_TAG]?: boolean };
const manifests: NfManifest[] = [];
// The page's JSON functions before our wrappers.
const origParse = JSON.parse;
const origStringify = JSON.stringify;

if (!w[NF_TAG]) {
  w[NF_TAG] = true;
  hookJson();
  answerCalls();
}

function hookJson() {
  const parse = origParse;
  const stringify = origStringify;
  JSON.parse = function (this: unknown, text: string, reviver?: (k: string, v: unknown) => unknown) {
    const out = parse.call(this, text, reviver);
    try {
      if (typeof text === 'string' && text.length > 100 && text.includes('timedtexttracks')) found(out);
    } catch {
      /* not a manifest */
    }
    return out;
  } as typeof JSON.parse;
  JSON.stringify = function (this: unknown, value: unknown, ...rest: unknown[]) {
    try {
      widenManifestRequest(value);
    } catch {
      /* not a manifest request */
    }
    return (stringify as (...a: unknown[]) => string).call(this, value, ...rest);
  } as typeof JSON.stringify;
}

function found(data: unknown) {
  const m = tracksFromManifest(data);
  if (!m || !m.tracks.length) return;
  const i = manifests.findIndex((x) => x.movieId === m.movieId);
  if (i >= 0) manifests.splice(i, 1);
  manifests.push(m);
  if (manifests.length > 8) manifests.shift();
  // As text: Firefox's content script then reads plain data, not page objects.
  window.postMessage({ [NF_TAG]: 1, manifest: origStringify(m) }, location.origin);
}

/** Netflix's player for the title playing, or undefined (not on a player page, or another API). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function player(): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vp = (window as any).netflix?.appContext?.state?.playerApp?.getAPI?.()?.videoPlayer;
  const ids: string[] = vp?.getAllPlayerSessionIds?.() ?? [];
  const id = ids.find((s) => s.startsWith('watch')) ?? ids[ids.length - 1];
  return id ? vp.getVideoPlayerBySessionId(id) : undefined;
}

function call(method: NfMethod, args: unknown[]): unknown {
  if (method === 'manifests') return manifests;
  const p = player();
  if (!p) return undefined;
  switch (method) {
    case 'time':
      return p.getCurrentTime();
    case 'seek':
      return p.seek(Number(args[0]));
    case 'play':
      return p.play();
    case 'pause':
      return p.pause();
    case 'movieId':
      return p.getMovieId?.();
    case 'setTextTrack': {
      const [id, lang] = args as [string, string];
      const list: { trackId?: string; bcp47?: string; isForcedNarrative?: boolean }[] = p.getTextTrackList?.() ?? [];
      const t = list.find((x) => x.trackId === id) ?? list.find((x) => x.bcp47 === lang && !x.isForcedNarrative);
      return t ? p.setTextTrack(t) : undefined;
    }
  }
}

function answerCalls() {
  document.addEventListener(NF_CALL, (e) => {
    let out: { value?: unknown; error?: string; missing?: true };
    try {
      const { method, args } = origParse(String((e as CustomEvent).detail)) as { method: NfMethod; args: unknown[] };
      if (!NF_METHODS.includes(method) || (method !== 'manifests' && !player())) out = { missing: true };
      else {
        const value = call(method, Array.isArray(args) ? args : []);
        // A promise (play, seek) can't cross: it was asked, that's all.
        out = { value: value instanceof Promise ? null : (value ?? null) };
      }
    } catch (err) {
      out = { error: String(err instanceof Error ? err.message : err) };
    }
    let json: string;
    try {
      json = origStringify(out);
    } catch {
      json = '{"value":null}';
    }
    document.dispatchEvent(new CustomEvent(NF_REPLY, { detail: json }));
  });
}
