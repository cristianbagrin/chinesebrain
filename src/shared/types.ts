import type { KeyAction } from './keys.ts';
import type { Pron } from './zhuyin.ts';

export type Status = 'fresh' | 'learning' | 'known';
export const STATUSES: Status[] = ['fresh', 'learning', 'known'];
/** Codes used in known-words.txt and the Claude export. */
export const STATUS_CODE: Record<Status, string> = { fresh: 'F', learning: 'L', known: 'K' };

/** One CC-CEDICT entry, with Taiwan reading and stats. */
export interface Entry {
  trad: string;
  simp: string;
  /** Numbered pinyin from CC-CEDICT, e.g. "xing1 qi1". */
  py: string;
  /** Numbered Taiwan (MOE) pinyin when it differs, else "". */
  tw: string;
  defs: string[];
  /** Zipf frequency * 10 (0 = unknown). 70+ very common, <30 rare. */
  zipf: number;
  /** TOCFL level 1..7 (0 = not in the list). Not shown; kept in the data. */
  tocfl: number;
  /** Frequency rank of the headword (1 = most common, 0 = unknown). */
  rank?: number;
  /** A word you stamped that no dictionary has (added so pages color it), not a real entry. */
  own?: boolean;
}

export interface LookupMatch {
  /** The text that matched (as written on the page). */
  text: string;
  /** Canonical headword (traditional) used as the word-list key. */
  word: string;
  entries: Entry[];
  /** A selection that is not a dictionary word (a name, a phrase, a sentence), translated. */
  phrase?: boolean;
}

export interface Token {
  text: string;
  /** Canonical traditional headword when the token is a dictionary word. */
  word?: string;
  /** Taiwan pinyin (numbered) for the token, if known. */
  py?: string;
  /** Traditional form of the token text (differs when the source is simplified). */
  trad?: string;
}

export interface Context {
  text: string;
  /** The word as written in the text when it differs from the headword (simplified, 台 for 臺). */
  q?: string;
  url: string;
  title?: string;
  /** Seconds into the video, for YouTube and Netflix contexts. */
  t?: number;
  at: number;
  src: 'yt' | 'nf' | 'web';
}

export interface WordRecord {
  w: string;
  s: Status;
  /** Taiwan pinyin with tone marks, captured when saved. */
  p?: string;
  /** Short gloss captured when saved. */
  g?: string;
  /** Pinyin per character, for the word list (worked out when it loads, never stored). */
  syl?: string[];
  added: number;
  updated: number;
  /** Status changes over time (oldest first). */
  hist: { t: number; s: Status }[];
  /** How many times the word was looked up. */
  looks: number;
  ctx: Context[];
}

/** An example sentence saved from the card ("I want to learn this one"). */
export interface SavedSentence {
  zh: string;
  en: string;
  at: number;
  /** The sentence it was edited from (a met sentence trimmed before saving). */
  from?: string;
}

export type LogEvent =
  | { at: number; k: 'look'; w: string; src: 'yt' | 'nf' | 'web'; url?: string }
  | { at: number; k: 'status'; w: string; s: Status | null; from?: Status | null }
  | { at: number; k: 'watch'; url: string; title?: string; secs: number; coverage?: number; lang?: string };

export type TranslationMode = 'show' | 'blur' | 'hide';
/** 'alt' = only while holding Option (Alt). */
export type HoverMode = 'hover' | 'alt' | 'off';
export type VoiceEngine = 'google' | 'system' | 'azure';

export interface Settings {
  hoverMode: HoverMode;
  /** With "hover" chosen: websites where the card waits for Option (Alt). */
  altSites: string[];
  /** With "hold Option" chosen: websites with auto-hover (the card opens without the key). */
  hoverSites: string[];
  disabledSites: string[];
  /** Our subtitles on YouTube (the switch in the player). */
  ytEnabled: boolean;
  /** Pronunciation above subtitle words (P toggles it). The name is older than 注音. */
  pinyin: boolean;
  /** How pronunciation is written everywhere: 注音 or Pinyin. */
  pron: Pron;
  /** Show the English line. */
  translation: TranslationMode;
  /** Pause while the mouse is over the subtitles. */
  pauseOnHover: boolean;
  /** Clicking a new word in the subtitles stamps it this status (clicking again undoes it), or nothing. */
  clickStamp: Status | 'off';
  subFontSize: number;
  /** Subtitle band: light (default) or dark. */
  subStyle: 'light' | 'dark';
  /** Shadowing: seconds to wait = line duration * factor. */
  shadowFactor: number;
  /** Lookup card text size. */
  cardSize: 'normal' | 'large';
  /** Color the Chinese words inside the card by status. */
  cardColors: boolean;
  /** Short sound when stamping a status. */
  sounds: boolean;
  /** Color words by status on every page (highlighter style). On by default since 1.9.2; a stored false (older installs saved every setting) is kept. */
  pageColors: boolean;
  /** A website's own choice (hostname -> on/off), set with the shortcut or the toolbar menu; it wins over pageColors. */
  siteColors: Record<string, boolean>;
  speechRate: number;
  /** Who reads words aloud: Google's online voice, the system voice, or Azure (own key). */
  voice: VoiceEngine;
  /** Optional Azure neural voice (free tier). */
  azureKey: string;
  azureRegion: string;
  azureVoice: string;
  /** Optional Gemini key for transcribing caption-less videos (opt-in per video). */
  geminiKey: string;
  geminiModel: string;
  /** Your own keys for the shortcuts (action -> key); the ones you didn't change aren't listed. */
  keys: Partial<Record<KeyAction, string>>;
}

export const DEFAULT_SETTINGS: Settings = {
  hoverMode: 'hover',
  altSites: [],
  hoverSites: [],
  disabledSites: [],
  ytEnabled: true,
  pinyin: true,
  pron: 'zhuyin',
  translation: 'blur',
  pauseOnHover: true,
  clickStamp: 'fresh',
  subFontSize: 30,
  subStyle: 'light',
  shadowFactor: 1.5,
  cardSize: 'normal',
  cardColors: true,
  sounds: true,
  pageColors: true,
  siteColors: {},
  speechRate: 0.9,
  voice: 'google',
  azureKey: '',
  azureRegion: 'eastasia',
  azureVoice: 'zh-TW-HsiaoChenNeural',
  geminiKey: '',
  geminiModel: 'gemini-3.8-flash',
  keys: {},
};

/** Stored settings (possibly from an older version) merged over the defaults. */
export function normalizeSettings(raw: Record<string, unknown> | undefined): Settings {
  const r = { ...(raw ?? {}) };
  // One pinyin switch replaced the separate subtitle and card ones.
  if (r.pinyin === undefined && (r.subPinyin !== undefined || r.cardPinyin !== undefined)) {
    r.pinyin = r.subPinyin === true || r.cardPinyin !== 'hover';
  }
  // Before the voice choice existed, an Azure key meant "use Azure".
  if (r.voice === undefined && typeof r.azureKey === 'string' && r.azureKey) r.voice = 'azure';
  // Holding Option replaced holding Shift.
  if (r.hoverMode === 'shift') r.hoverMode = 'alt';
  // "Clicking a new word stamps it Fresh" (on/off) became a choice of pile.
  if (r.clickStamp === undefined && r.autoFreshOnClick === false) r.clickStamp = 'off';
  delete r.autoFreshOnClick;
  if (!['fresh', 'learning', 'known', 'off'].includes(r.clickStamp as string)) delete r.clickStamp;
  delete r.subPinyin;
  delete r.cardPinyin;
  delete r.markUntracked; // the dotted underline on new subtitle words was dropped
  if (r.pron !== 'pinyin' && r.pron !== 'zhuyin') delete r.pron;
  return { ...DEFAULT_SETTINGS, ...(r as Partial<Settings>) };
}

/** How the card opens on this website: your choice, unless the website is an exception to it. */
export function cardMode(s: Settings, host: string): HoverMode {
  if (s.hoverMode === 'off' || s.disabledSites.includes(host)) return 'off';
  if (s.hoverMode === 'hover') return s.altSites.includes(host) ? 'alt' : 'hover';
  return s.hoverSites.includes(host) ? 'hover' : 'alt';
}

/**
 * A website's own way to open the card (hover, alt or off), as the exception lists record it:
 * choosing the global mode clears its exceptions.
 */
export function setSiteMode(s: Settings, host: string, mode: HoverMode): Pick<Settings, 'altSites' | 'hoverSites' | 'disabledSites'> {
  const without = (list: string[]) => list.filter((h) => h !== host);
  const out = { altSites: without(s.altSites), hoverSites: without(s.hoverSites), disabledSites: without(s.disabledSites) };
  if (mode === 'off') out.disabledSites.push(host);
  else if (s.hoverMode === 'hover' && mode === 'alt') out.altSites.push(host);
  else if (s.hoverMode === 'alt' && mode === 'hover') out.hoverSites.push(host);
  return out;
}

/** Are page colors on for this host (its own exception, else the global switch)? */
export function colorsOn(s: Settings, host: string): boolean {
  return s.siteColors[host] ?? s.pageColors;
}

/**
 * The website a frame belongs to: the tab's own address, so a page's frames (Claude's
 * artifacts, embeds) follow that website's switches. `own` when the tab isn't a web page.
 */
export function siteHost(tabUrl: string | undefined, own: string): string {
  try {
    const u = new URL(tabUrl ?? '');
    if (/^https?:$/.test(u.protocol)) return u.hostname;
  } catch {
    /* no address */
  }
  return own;
}

/** Language of the second subtitle line. */
export const TRANS_LANG = 'en';

export type Msg =
  | { type: 'lookup'; text: string }
  | { type: 'lookupPhrase'; text: string }
  | { type: 'segment'; lines: string[] }
  | { type: 'statuses' }
  | { type: 'setStatus'; word: string; status: Status | null; entry?: Entry; ctx?: Context }
  | { type: 'looked'; word: string; src: 'yt' | 'nf' | 'web'; url?: string; entry?: Entry; ctx?: Context }
  | { type: 'getWord'; word: string }
  | { type: 'settings' }
  | { type: 'saveSettings'; settings: Partial<Settings> }
  | { type: 'watch'; url: string; title?: string; secs: number; coverage?: number; lang?: string };
