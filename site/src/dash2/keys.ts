// Key names as this computer calls them: Alt and Ctrl on Windows and Linux, ⌥ Option and ⌘ on a Mac.
// (A shared site/src/keys.ts may replace this; until then the Dashboard keeps its own.)
export const MAC = /Mac|iPhone|iPad/.test(navigator.platform);

const NAMES: Record<string, [string, string]> = {
  Alt: ['Alt', '⌥ Option'],
  Ctrl: ['Ctrl', '⌘'],
  Shift: ['Shift', '⇧ Shift'],
};

/** "Alt" → "⌥ Option" on a Mac; anything else as it is. */
export const keyName = (k: string) => NAMES[k]?.[MAC ? 1 : 0] ?? k;
