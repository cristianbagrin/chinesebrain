import { state } from './state.ts';

/**
 * The website's dashboard is the word list. On our own site (and nowhere else) the page can ask
 * the extension for the words in this browser and change them, so the list works without an
 * account and nothing is uploaded for it. Only the requests below are passed on; settings and
 * API keys are not among them.
 */
const PASSED = new Set(['allData', 'setStatus', 'getWord', 'importWords', 'importList', 'account', 'syncNow', 'resetWords', 'restoreList']);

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
      // `can`: the settings the page may change (the first run's 注音 / pinyin choice).
      if (m?.type === 'prefs') reply({ sounds: state.settings.sounds, pron: state.settings.pron, version: browser.runtime.getManifest().version, can: ['pron'] });
      // One setting only, and only to one of its two values: never anything else in Settings.
      else if (m?.type === 'setPron') {
        const pron = (m as { pron?: unknown }).pron;
        if (pron !== 'zhuyin' && pron !== 'pinyin') return reply(undefined, 'Not something the page can ask for.');
        reply(await browser.runtime.sendMessage({ type: 'saveSettings', settings: { pron } }));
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
  // The site writes readings the way you chose in Settings (注音 or pinyin), and follows a change.
  const pron = () => {
    if (document.documentElement.dataset.cbPron !== state.settings.pron) document.documentElement.dataset.cbPron = state.settings.pron;
  };
  pron();
  state.onChange(pron);
  // The page waits for this before it decides where the list comes from.
  document.documentElement.dataset.cbExt = browser.runtime.getManifest().version;
  window.postMessage({ cb: 'ready' }, location.origin);
}
