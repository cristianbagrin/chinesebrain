import type { Settings } from './types.ts';

/** Everything a single key can do; each can be changed in Settings. */
export const KEY_ACTIONS = {
  fresh: { label: '新 Fresh', group: 'card', key: '1' },
  learning: { label: '學 Learning', group: 'card', key: '2' },
  known: { label: '熟 Known', group: 'card', key: '3' },
  remove: { label: 'Remove from your list', group: 'card', key: '0' },
  say: { label: 'Say it', group: 'card', key: 'v' },
  images: { label: 'Images', group: 'card', key: 'i' },
  prev: { label: 'Previous line', group: 'yt', key: 'a' },
  replay: { label: 'Replay line', group: 'yt', key: 's' },
  next: { label: 'Next line', group: 'yt', key: 'd' },
  loop: { label: 'Loop line', group: 'yt', key: 'r' },
  shadow: { label: 'Shadowing', group: 'yt', key: 'q' },
  pinyin: { label: 'Pronunciation', group: 'yt', key: 'p' },
  english: { label: 'English line', group: 'yt', key: 'x' },
  transcript: { label: 'Transcript', group: 'yt', key: 'e' },
} as const;

export type KeyAction = keyof typeof KEY_ACTIONS;
export type KeyGroup = 'card' | 'yt';

/** The key for an action ('' when you switched it off). */
export function keyOf(s: Settings, action: KeyAction): string {
  return s.keys?.[action] ?? KEY_ACTIONS[action].key;
}

/** How a key is written on a button or in a hint. */
export function keyLabel(key: string): string {
  if (key === ' ') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key.replace(/^Arrow/, '');
}

/** A key event as it is stored: one lowercase character, or the key's name. */
export function keyName(e: { key: string }): string {
  return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}

/** Which action in this group the pressed key stands for. */
export function actionFor(s: Settings, e: { key: string }, group: KeyGroup): KeyAction | undefined {
  const k = keyName(e);
  for (const a of Object.keys(KEY_ACTIONS) as KeyAction[]) {
    if (KEY_ACTIONS[a].group === group && keyOf(s, a) === k) return a;
  }
  return undefined;
}

// ---------- Key names as this computer calls them ----------
// The one place the UI's modifier and Enter names come from (the extension's pages, the card, the
// players, and the website through site/src/keys.ts): Alt on Windows and Linux, ⌥ Option on a Mac.

/** A key the UI names: Alt/Option, Ctrl/Command (the shortcut key), Shift, Enter/Return, Control. */
export type KeyId = 'alt' | 'mod' | 'shift' | 'enter' | 'ctrl';

const NAMES: Record<KeyId, [pc: string, mac: string]> = {
  alt: ['Alt', '⌥ Option'],
  mod: ['Ctrl', '⌘ Command'],
  shift: ['Shift', '⇧ Shift'],
  enter: ['Enter', 'Return'],
  ctrl: ['Ctrl', '⌃ Control'],
};
/** The Mac's symbols, written together in a shortcut (⌥⇧C), as its menus do. */
const SYMBOLS: Partial<Record<KeyId, string>> = { alt: '⌥', mod: '⌘', shift: '⇧', ctrl: '⌃' };

/** Is this a Mac (or an iPad, iPhone)? */
export function isMac(nav: { platform?: string; userAgentData?: { platform?: string } } | undefined = globalThis.navigator as never): boolean {
  const p = nav?.userAgentData?.platform || nav?.platform || '';
  return /^mac|iphone|ipad|ipod/i.test(p);
}

/** A key's name on this computer: keyText('alt') is "⌥ Option" on a Mac, "Alt" elsewhere. */
export function keyText(k: KeyId, mac = isMac()): string {
  return NAMES[k][mac ? 1 : 0];
}

/** A shortcut on this computer: combo(['alt', 'shift'], 'C') is "⌥⇧C" on a Mac, "Alt+Shift+C" elsewhere. */
export function combo(mods: KeyId[], key = '', mac = isMac()): string {
  if (mac) return mods.map((m) => SYMBOLS[m] ?? NAMES[m][1]).join('') + key.toUpperCase();
  return [...mods.map((m) => NAMES[m][0]), ...(key ? [key.toUpperCase()] : [])].join('+');
}

/**
 * A browser shortcut as the browser reports it ("Alt+Shift+C" from Firefox, "⌥⇧C" from Chrome on a Mac), in this
 * computer's words. In extension shortcuts "Ctrl" is ⌘ Command on a Mac and "MacCtrl" the Control key.
 */
export function shortcutText(raw: string | undefined, mac = isMac()): string {
  if (!raw) return 'not set';
  const mods: KeyId[] = [];
  let key = '';
  const words = raw.includes('+') ? raw.split('+') : [...raw];
  for (const w of words.map((x) => x.trim()).filter(Boolean)) {
    const m: KeyId | undefined = /^(alt|option|⌥)$/i.test(w)
      ? 'alt'
      : /^(shift|⇧)$/i.test(w)
        ? 'shift'
        : /^(macctrl|⌃|control)$/i.test(w)
          ? 'ctrl'
          : /^(ctrl|command|cmd|meta|⌘)$/i.test(w)
            ? mac ? 'mod' : 'ctrl'
            : undefined;
    if (m) mods.push(m);
    else key += w;
  }
  return combo(mods, key, mac);
}

const KEY_IDS = new Set<string>(Object.keys(NAMES));

/**
 * Names every key marked in the page: <kbd data-key="alt"></kbd> reads "⌥ Option" on a Mac. An element with
 * data-key-mac and data-key-pc children (both forms in the HTML, so nothing changes once the script runs) is left
 * to the stylesheet; this fills only the rest.
 */
export function fillKeys(root: ParentNode = document, mac = isMac()): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-key]')) {
    if (el.querySelector('[data-key-mac]')) continue;
    const k = el.dataset.key!;
    if (KEY_IDS.has(k)) el.textContent = keyText(k as KeyId, mac);
  }
}
