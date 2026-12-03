// Key names on the website, as this computer calls them: Alt on Windows and Linux, ⌥ Option on a Mac (likewise
// Ctrl / ⌘ Command, Shift / ⇧ Shift, Enter / Return). The names themselves live in src/shared/keys.ts, shared with
// the extension.
//
// In a page's HTML a key is written with both names, and the stylesheet shows the right one, so nothing changes
// when scripts run (early.js marks the computer from <head>, before the page draws):
//   <kbd data-key="alt" data-js-text><span data-key-mac>⌥ Option</span><span data-key-pc>Alt</span></kbd>
// Words that scripts write use keyName('alt'); an empty <kbd data-key="alt"></kbd> is filled by fillKeys().
import { combo, fillKeys, isMac, keyText, type KeyId } from '../../src/shared/keys.ts';

export { combo, fillKeys, isMac, type KeyId };

/** A key's name on this computer: keyName('alt') is "⌥ Option" on a Mac, "Alt" elsewhere. */
export const keyName = (k: KeyId): string => keyText(k);

/** Marks the page with the computer it's on (html[data-os="mac"|"pc"]), for the stylesheet. */
export function markComputer(root: HTMLElement = document.documentElement): void {
  root.dataset.os = isMac() ? 'mac' : 'pc';
}
