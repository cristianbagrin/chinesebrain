/**
 * The settings our own website (the first run at /brain/start, the Dashboard's Settings) may change through the
 * bridge (src/content/bridge.ts), and the values each may take. Nothing else in Settings (keys, sites, voices) can be reached from a page.
 */
export const PAGE_PREFS = {
  pron: ['zhuyin', 'pinyin'],
  pinyin: [true, false],
  translation: ['show', 'blur', 'hide'],
  pageColors: [true, false],
  sounds: [true, false],
} as const;

export type PagePrefs = { -readonly [K in keyof typeof PAGE_PREFS]: (typeof PAGE_PREFS)[K][number] };

/** The change, if every key is one of PAGE_PREFS with one of its values; else null. */
export function pagePrefs(want: unknown): Partial<PagePrefs> | null {
  if (!want || typeof want !== 'object' || Array.isArray(want)) return null;
  const entries = Object.entries(want);
  if (!entries.length) return null;
  for (const [k, v] of entries) {
    if (!Object.hasOwn(PAGE_PREFS, k) || !(PAGE_PREFS[k as keyof typeof PAGE_PREFS] as readonly unknown[]).includes(v)) return null;
  }
  return want as Partial<PagePrefs>;
}
