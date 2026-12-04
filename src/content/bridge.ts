import { PAGE_PREFS, pagePrefs } from '../shared/page-prefs.ts';
import { state } from './state.ts';

/**
 * The website's dashboard is the word list. On our own site (and nowhere else) the page can ask
 * the extension for the words in this browser and change them, so the list works without an
 * account and nothing is uploaded for it. Only the requests below are passed on; settings and
 * API keys are not among them.
 */
const PASSED = new Set(['allData', 'setStatus', 'getWord', 'importWords', 'importList', 'account', 'syncNow', 'resetWords', 'restoreList', 'openOptions']);

/** On our own site, tell the page what you just did, so How it works can tick it off. */
export function signal(did: 'card' | 'stamp' | 'select') {
  if (location.origin === __SITE__ && window === window.top) window.postMessage({ cb: 'did', did }, location.origin);
}

export function startBridge() {
  if (location.origin !== __SITE__ || window !== window.top) return;
  window.addEventListener('message', async (e) => {
    const d = e.data as { cb?: string; id?: number; msg?: { type?: string; at?: number } } | undefined;
    if (e.source !== window || e.origin !== location.origin || d?.cb !== 'req' || typeof d.id !== 'number') return;
    const reply = (result: unknown, error?: string) => window.postMessage({ cb: 'res', id: d.id, result, error }, location.origin);
    try {
      const m = d.msg;
      // `can`: the settings the first run (/brain/start) may change, with their values now; `options`: the page
      // may open Settings (openOptions), the one place for them.
      if (m?.type === 'prefs') {
        const s = state.settings;
        const now = Object.fromEntries(Object.keys(PAGE_PREFS).map((k) => [k, s[k as keyof typeof PAGE_PREFS]]));
        reply({ sounds: s.sounds, pron: s.pron, version: browser.runtime.getManifest().version, can: Object.keys(PAGE_PREFS), now, options: true });
      }
      // Only the settings in PAGE_PREFS, each only to one of its listed values: never anything else in Settings.
      else if (m?.type === 'setPrefs') {
        const want = pagePrefs((m as { settings?: unknown }).settings);
        if (!want) return reply(undefined, 'Not something the page can ask for.');
        reply(await browser.runtime.sendMessage({ type: 'saveSettings', settings: want }));
      }
      // When "Download new" last ran: the export picks up from there.
      else if (m?.type === 'mark') {
        if (typeof m.at === 'number') await browser.storage.local.set({ lastExportAt: m.at });
        reply(((await browser.storage.local.get('lastExportAt')).lastExportAt as number | undefined) ?? 0);
      } else if (m?.type && PASSED.has(m.type)) reply(await browser.runtime.sendMessage(m));
      else reply(undefined, 'Not something the page can ask for.');
    } catch (err) {
      reply(undefined, String(err instanceof Error ? err.message : err));
    }
  });
  // The site writes readings the way you chose in Settings (注音 or pinyin, or none with them off), and follows a change.
  const pron = () => {
    const root = document.documentElement.dataset;
    if (root.cbPron !== state.settings.pron) root.cbPron = state.settings.pron;
    if (root.cbPinyin !== String(state.settings.pinyin)) root.cbPinyin = String(state.settings.pinyin);
  };
  pron();
  state.onChange(pron);
  // The page waits for this before it decides where the list comes from.
  document.documentElement.dataset.cbExt = browser.runtime.getManifest().version;
  window.postMessage({ cb: 'ready' }, location.origin);
}
