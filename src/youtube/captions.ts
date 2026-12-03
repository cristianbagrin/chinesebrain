// YouTube's caption tracks; the cue parsing and timing every video site shares is in src/subs/cues.ts.
export * from '../subs/cues.ts';

export interface TrackInfo {
  languageCode: string;
  kind?: string;
  name: string;
  vssId?: string;
  isTranslatable?: boolean;
}

const ZH_ORDER = ['zh-TW', 'zh-Hant', 'zh-HK', 'zh', 'zh-Hans', 'zh-CN', 'zh-SG'];

/** Best Chinese track: manual Traditional first, auto-generated last. */
export function pickChinese(tracks: TrackInfo[]): TrackInfo | undefined {
  const zh = tracks.filter((t) => /^zh\b/i.test(t.languageCode));
  const score = (t: TrackInfo) => {
    const i = ZH_ORDER.findIndex((c) => c.toLowerCase() === t.languageCode.toLowerCase());
    return (t.kind === 'asr' ? 100 : 0) + (i < 0 ? 50 : i);
  };
  return zh.sort((a, b) => score(a) - score(b))[0];
}

export function pickTranslation(tracks: TrackInfo[], lang: string): TrackInfo | undefined {
  return tracks.find((t) => t.languageCode.split('-')[0] === lang && t.kind !== 'asr');
}

/** Language info from a timedtext URL. */
export function urlInfo(url: string): { lang: string; tlang: string; kind: string; v: string } {
  const u = new URL(url);
  return {
    lang: u.searchParams.get('lang') ?? '',
    tlang: u.searchParams.get('tlang') ?? '',
    kind: u.searchParams.get('kind') ?? '',
    v: u.searchParams.get('v') ?? '',
  };
}

