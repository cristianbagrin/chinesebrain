import { metSentence, saveInList } from '../shared/context.ts';
import { CJK, Dictionary } from '../shared/dict.ts';
import type { Entry, LookupMatch, SavedSentence } from '../shared/types.ts';
import { numberedToMarked } from '../shared/pinyin.ts';
import { buildClaudeExport, exportCount } from '../shared/export.ts';
import { today } from '../shared/time.ts';
import { colorsOn, DEFAULT_SETTINGS, normalizeSettings, siteHost, type Msg, type Settings, type Status, type WordRecord } from '../shared/types.ts';
import { freshen, isPlaceholder, shortGloss, withSurface } from '../shared/gloss.ts';
import { Store, stored, storedKeys } from './store.ts';
import { SITE, Sync } from './sync.ts';
import { geminiExamples, geminiModels, geminiTranscribe } from './gemini.ts';
import { checkAzure, ttsAudio } from './speech.ts';
import { translateLines } from './translate.ts';
import { ExampleBank } from './examples.ts';
import { cachedCaptions, startCaptionCapture } from './youtube.ts';
import { fetchNetflixSubs } from './netflix.ts';
import { audioOut, createMenu, injectContent, insertCSS, keepAlive, onMenuClicked } from '../platform/compat.ts';
import { cachedHookCaptions, startHookCapture } from '../platform/yt-capture.ts';

declare const __TEST__: boolean;

let dict: Dictionary | undefined;
const dictReady = loadDictionary();
const store = new Store();
const storeReady = store.load();

// The optional account: a word stamped in another browser lands in this one's list too.
const sync = new Sync((k, v) => {
  if (!k.startsWith('w:')) return;
  const rec = v as WordRecord | undefined;
  if (rec) {
    store.words.set(rec.w, rec);
    if (dict) addOwnWord(dict, rec.w, rec.g);
  } else store.words.delete(k.slice(2));
});

// Changes made elsewhere (Plus marking a word Known, another browser) come down when he switches tab or a page loads.
browser.tabs.onActivated.addListener(() => sync.fresh());
browser.tabs.onUpdated.addListener((_id, ch) => {
  if (ch.status === 'complete') sync.fresh();
});

// First run: a page that shows how it works (with Chinese to try it on).
browser.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install' && !__TEST__) void browser.tabs.create({ url: `${SITE}/brain/guide#welcome` });
});

// Chrome has no filterResponseData: a page hook copies the caption bodies instead.
if (__CHROME__) startHookCapture();
else startCaptionCapture();

/** Example sentences, and the best two for a word and for you. */
const examples = new ExampleBank();
const examplesReady = loadExamples();

async function loadExamples() {
  try {
    const res = await fetch(browser.runtime.getURL('data/examples.tsv.gz'));
    if (!res.ok) return;
    examples.load(await new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).text());
  } catch {
    /* no example file in this build */
  }
}

async function gunzipText(path: string): Promise<string> {
  const res = await fetch(browser.runtime.getURL(path));
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).text();
}

async function loadDictionary(): Promise<Dictionary> {
  const t0 = performance.now();
  // CC-CEDICT, then names and foods it lacks (Taiwan places, dishes) from Wikidata.
  const [text, names] = await Promise.all([gunzipText('data/dict.tsv.gz'), gunzipText('data/names.tsv.gz').catch(() => '')]);
  dict = Dictionary.fromTsv(text + '\n' + names);
  console.log(`[chinese-brain] dictionary: ${dict.entries.length} entries in ${Math.round(performance.now() - t0)} ms`);
  return dict;
}

/** Words and names you stamped that no dictionary has: they become words, so pages color them. */
const ownWordsReady = Promise.all([dictReady, storeReady]).then(([d]) => {
  for (const r of store.words.values()) addOwnWord(d, r.w, r.g);
});

const OWN_WORD = /^[㐀-䶿一-鿿豈-﫿]{2,8}$/;
function addOwnWord(d: Dictionary, word: string, gloss?: string) {
  if (OWN_WORD.test(word)) d.addWord({ trad: word, simp: word, py: '', tw: '', defs: [isPlaceholder(gloss) ? '(your own word)' : gloss!], zipf: 0, tocfl: 0, rank: 0, own: true });
}

/**
 * The card for a selection: the dictionary word when it is one, otherwise the selection
 * itself (a name, a phrase, a sentence) with its reading and a translation.
 */
async function lookupPhrase(d: Dictionary, raw: string): Promise<LookupMatch[]> {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!CJK.test(text)) return [];
  if (d.has(text)) {
    const all = d.lookup(text);
    const exact = all.find((m) => m.text === text);
    return exact ? [exact, ...all.filter((m) => m !== exact)] : all;
  }
  const py = d
    .segment(text)
    .filter((t) => CJK.test(t.text))
    .map((t) => t.py ?? [...t.text].map((c) => d.charEntry(c)?.tw || d.charEntry(c)?.py || '?').join(' '))
    .join(' ');
  const en = await Promise.race([
    translateLines([text], 'zh-TW', 'en').then((r) => r[0], () => ''),
    new Promise<string>((ok) => setTimeout(() => ok(''), 5000)),
  ]);
  const entry: Entry = { trad: text, simp: text, py, tw: '', defs: [en || '(not in the dictionary)'], zipf: 0, tocfl: 0, rank: 0 };
  return [{ text, word: text, entries: [entry], phrase: true }];
}

// Right-click a selection (on a page, in a search box or a text field): its card.
createMenu({ id: 'cb-lookup', title: 'Look up “%s”', contexts: ['selection'] });
onMenuClicked(async (info, tab) => {
  if (info.menuItemId !== 'cb-lookup' || tab?.id == null) return;
  const msg = { type: 'lookupSelection', text: info.selectionText ?? '' };
  const opts = { frameId: info.frameId ?? 0 };
  try {
    await browser.tabs.sendMessage(tab.id, msg, opts);
  } catch {
    // Inside a frame the content script doesn't run in on its own: start it there, then ask again.
    try {
      await injectContent(tab.id, opts.frameId);
      for (let i = 0; ; i++) {
        await new Promise((ok) => setTimeout(ok, 200));
        try {
          await browser.tabs.sendMessage(tab.id, msg, opts);
          break;
        } catch (e) {
          if (i >= 9) throw e; // it starts once its settings have loaded
        }
      }
    } catch (e) {
      console.warn('[chinese-brain] no lookup in this frame', e);
    }
  }
});

// The shortcuts: page colors on or off for this website (Alt+Shift+C) or for every website (Alt+Shift+A).
browser.commands.onCommand.addListener(async (name) => {
  if (name !== 'toggle-colors' && name !== 'toggle-colors-all') return;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let host = '';
  try {
    const u = new URL(tab?.url ?? '');
    if (/^https?:$/.test(u.protocol)) host = u.hostname;
  } catch {
    /* not a web page */
  }
  const s = await getSettings();
  const toast = (text: string) => (tab?.id == null ? undefined : browser.tabs.sendMessage(tab.id, { type: 'toast', text }).catch(() => {}));
  if (name === 'toggle-colors-all') {
    // The sites you switched on their own keep their setting.
    await browser.storage.local.set({ settings: { ...s, pageColors: !s.pageColors } });
    return void toast(`Word colors ${s.pageColors ? 'off' : 'on'} on every website`);
  }
  if (!host || tab?.id == null) return;
  if (s.hoverMode === 'off' || s.disabledSites.includes(host)) return toast('Chinese Brain is off on this site. Turn it on in the toolbar menu first.');
  const next = !colorsOn(s, host);
  // A website's own choice is remembered, whatever "every website" is set to later.
  const siteColors = { ...s.siteColors, [host]: next };
  await browser.storage.local.set({ settings: { ...s, siteColors } });
  void toast(`Word colors ${next ? 'on' : 'off'} on ${host.replace(/^www\./, '')}`);
});

/**
 * A word broken down top to bottom: smaller words first, then their characters
 * (臺北市 -> 臺北 -> 臺, 北; then 市). Readings come from the whole word, so a
 * part is read the way it is read here.
 */
function breakdown(d: Dictionary, word: string, sylls: string[], depth = 0, out: { ch: string; py: string; gloss: string; depth: number }[] = []) {
  const aligned = sylls.length === [...word].length;
  let i = 0;
  for (const part of d.split(word)) {
    const n = [...part].length;
    const py = aligned ? sylls.slice(i, i + n).join(' ') : '';
    let e: Entry | undefined;
    if (n === 1) e = d.charEntry(part, aligned ? sylls[i] : undefined);
    else {
      const list = d.get(part);
      e = list.find((x) => (x.tw || x.py).toLowerCase() === py.toLowerCase()) ?? list[0];
    }
    out.push({ ch: part, py: py || (e ? e.tw || e.py : ''), gloss: e ? shortGloss(e) : '', depth });
    if (n > 1) breakdown(d, part, aligned ? sylls.slice(i, i + n) : [], depth + 1, out);
    i += n;
  }
  return out;
}

async function getSettings(): Promise<Settings> {
  const { settings } = await browser.storage.local.get('settings');
  return normalizeSettings(settings as Record<string, unknown> | undefined);
}

browser.runtime.onMessage.addListener((msg: Msg | { type: string; [k: string]: unknown }, sender) => {
  const m = msg as Msg;
  switch (m.type) {
    case 'lookup':
      return ownWordsReady.then(() => dict!.lookup(m.text));
    case 'lookupPhrase':
      return ownWordsReady.then(() => lookupPhrase(dict!, m.text));
    case 'segment':
      return ownWordsReady.then(() => m.lines.map((l) => dict!.segment(l)));
    case 'statuses':
      return storeReady.then(() => store.statuses());
    case 'getWord':
      return storeReady.then(() => store.words.get(m.word) ?? null);
    case 'setStatus':
      return storeReady.then(async () => {
        await store.setStatus(m.word, m.status, m.entry, m.ctx);
        // A stamped name or phrase from a selection: a word from now on.
        if (m.status && dict) addOwnWord(dict, m.word, m.entry ? shortGloss(m.entry) : undefined);
        return true;
      });
    case 'looked':
      return storeReady.then(() => store.looked(m.word, m.src, m.url, m.ctx)).then(() => true);
    case 'watch':
      store.log({ at: Date.now(), k: 'watch', url: m.url, title: m.title, secs: m.secs, coverage: m.coverage, lang: m.lang });
      return Promise.resolve(true);
    case 'settings':
      return getSettings();
    case 'saveSettings':
      return getSettings().then((s) => browser.storage.local.set({ settings: { ...s, ...m.settings } }).then(() => true));
  }
  const any = msg as { type: string; [k: string]: unknown };
  switch (any.type) {
    case 'siteHost':
      return Promise.resolve(siteHost(sender.tab?.url, ''));
    case 'ytCached':
      if (__CHROME__) return sender.tab?.id != null ? cachedHookCaptions(sender.tab.id) : Promise.resolve([]);
      return Promise.resolve(sender.tab?.id != null ? cachedCaptions(sender.tab.id) : []);
    case 'nfSubs':
      // A Netflix subtitle file from the title's manifest (src/netflix): Netflix's CDN only.
      return fetchNetflixSubs(String(any.url ?? ''));
    case 'allData':
      return Promise.all([storeReady, dictReady]).then(async ([, d]) => {
        const saved: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(await stored('sav:'))) saved[k.slice(4)] = v;
        return { words: [...store.words.values()].map((w) => freshen(d, w)), logs: await store.allLogs(), saved };
      });
    case 'newCount':
    case 'downloadNew':
      // The toolbar menu's "Download new": what changed since the last export, as a file. Done here,
      // not in the menu, so closing the menu can't cut it short. Not passed to the website.
      const count = any.type === 'newCount';
      return Promise.all([storeReady, dictReady]).then(async ([, d]) => {
        const at = Date.now();
        const since = ((await browser.storage.local.get('lastExportAt')).lastExportAt as number | undefined) ?? 0;
        const saved: Record<string, SavedSentence[]> = {};
        for (const [k, v] of Object.entries(await stored('sav:'))) saved[k.slice(4)] = v as SavedSentence[];
        const words = [...store.words.values()].map((w) => freshen(d, w));
        const logs = await store.allLogs();
        if (count) return exportCount(words, logs, since, saved);
        const text = buildClaudeExport(words, logs, since, saved);
        const type = 'text/tab-separated-values;charset=utf-8';
        // A service worker (Chrome) has no blob URLs; Firefox refuses data: URLs here.
        const url = __CHROME__ ? `data:${type},${encodeURIComponent(text)}` : URL.createObjectURL(new Blob([text], { type }));
        // The save-as dialog opens in the folder used last. Cancel it and nothing counts as downloaded.
        const kept = await saveAs(url, `chinese-brain-${today()}.tsv`);
        if (!__CHROME__) URL.revokeObjectURL(url);
        if (kept) await browser.storage.local.set({ lastExportAt: at });
        return kept;
      });
    case 'importWords':
      return storeReady.then(() => store.importWords(any.words as never, (any.mode as 'merge' | 'replace') ?? 'merge'));
    case 'insertCSS':
      if (sender.tab?.id != null)
        return insertCSS(sender.tab.id, sender.frameId ?? 0, any.css as string).then(() => true);
      return undefined;
    case 'importList':
      // [{ w, s, t }] from known-words.txt style lists. Existing words keep their history.
      return Promise.all([dictReady, storeReady]).then(async ([d]) => {
        const recs: WordRecord[] = [];
        const seen = new Set<string>();
        for (const item of any.items as { w: string; s: Status; t: number }[]) {
          const e = d.get(item.w)[0];
          const w = e && e.trad.length === item.w.length ? e.trad : item.w;
          if (seen.has(w)) continue;
          seen.add(w);
          const prev = store.words.get(w);
          if (prev?.s === item.s) continue;
          const t = item.t || Date.now();
          if (prev && item.t && prev.updated > item.t) continue; // a newer status set here wins
          recs.push({
            ...(prev ?? { w, added: t, hist: [], looks: 0, ctx: [] }),
            s: item.s,
            updated: Math.max(t, prev?.updated ?? 0),
            hist: [...(prev?.hist ?? []), { t, s: item.s }],
            p: e ? numberedToMarked(e.tw || e.py) : prev?.p,
            g: e ? shortGloss(e) : prev?.g,
          } as WordRecord);
        }
        for (const r of recs) store.log({ at: Date.now(), k: 'status', w: r.w, s: r.s, from: store.words.get(r.w)?.s ?? null });
        return store.importWords(recs, 'replace');
      });
    case 'resetWords':
      // The Dashboard's Reset. The next "Download new" starts from here.
      return storeReady.then(async () => {
        const n = await store.reset();
        await browser.storage.local.set({ lastExportAt: Date.now() });
        return n;
      });
    case 'restoreList':
      // Undo a Reset: the words as they were, and their saved sentences.
      return storeReady.then(async () => {
        const n = await store.importWords((any.words as WordRecord[]) ?? [], 'replace');
        const saved = (any.saved ?? {}) as Record<string, SavedSentence[]>;
        const back = Object.fromEntries(Object.entries(saved).filter(([, v]) => Array.isArray(v) && v.length).map(([w, v]) => ['sav:' + w, v]));
        if (Object.keys(back).length) await browser.storage.local.set(back);
        return n;
      });
    case 'account':
      return sync.info();
    case 'signIn':
      return storeReady.then(() => sync.signIn(String(any.email), String(any.password), !!any.create));
    case 'signOut':
      return sync.signOut();
    case 'forgot':
      return sync.forgot(String(any.email));
    case 'syncNow':
      return sync.now().then(() => sync.info());
    case 'openOptions':
      return browser.tabs.create({ url: browser.runtime.getURL('options.html' + (any.hash ? '#' + any.hash : '')) }).then(() => true);
    case 'testSet':
      if (!__TEST__) return undefined;
      return browser.storage.local.set(any.data as Record<string, unknown>).then(() => true);
    case 'openPage':
      if (!__TEST__) return undefined;
      return browser.tabs.create({ url: browser.runtime.getURL(String(any.page)) }).then(() => true);
    case 'translate':
      return translateLines(any.lines as string[], String(any.sl ?? 'zh-TW'), String(any.tl ?? 'en')).catch((e) => {
        console.warn('[chinese-brain] translate fallback failed', e);
        return null;
      });
    case 'tts':
      return getSettings().then((st) =>
        ttsAudio(any.engine as 'google' | 'azure', String(any.text), st).then(
          (audio) => ({ audio: audioOut(audio) }),
          (e) => ({ error: String(e instanceof Error ? e.message : e) }),
        ),
      );
    case 'azureCheck':
      return checkAzure(String(any.key ?? ''), String(any.region ?? 'eastasia'));
    case 'geminiModels':
      return geminiModels(String(any.key ?? '')).then(
        (models) => ({ models }),
        (e) => ({ error: String(e instanceof Error ? e.message : e) }),
      );
    case 'hideExample':
      // Delete an example sentence for good (a Gemini one is dropped, so a new one can be written).
      return browser.storage.local.get(['exh:' + any.word, 'gex:' + any.word]).then((got) => {
        const word = String(any.word);
        const zh = String(any.zh);
        const hidden = [...new Set([...((got['exh:' + word] as string[] | undefined) ?? []), zh])];
        const gex = ((got['gex:' + word] as [string, string][] | undefined) ?? []).filter(([x]) => x !== zh);
        return browser.storage.local.set({ ['exh:' + word]: hidden, ['gex:' + word]: gex }).then(() => true);
      });
    case 'saveSentence':
      // Save (or unsave) an example sentence; saved ones go into the export for Claude.
      return browser.storage.local.get('sav:' + any.word).then((got) => {
        const key = 'sav:' + any.word;
        const list = saveInList((got[key] as SavedSentence[] | undefined) ?? [], {
          zh: String(any.zh),
          en: String(any.en ?? ''),
          on: !!any.on,
          replace: any.replace ? String(any.replace) : undefined,
          from: any.from ? String(any.from) : undefined,
        });
        return (list.length ? browser.storage.local.set({ [key]: list }) : browser.storage.local.remove(key)).then(() => true);
      });
    case 'forgetContext':
      return storeReady.then(() => store.removeContext(String(any.word), String(any.text))).then(() => true);
    case 'geminiExamples':
      return Promise.all([getSettings(), dictReady]).then(async ([st, d]) => {
        if (!st.geminiKey) return { error: 'Add a Gemini API key in Settings first.' };
        const word = String(any.word);
        const e = d.get(word)[0];
        try {
          await keepAlive(geminiExamples(word, e ? shortGloss(e) : '', st.geminiKey, st.geminiModel, Math.max(1, Number(any.want) || 2)));
          return { ok: true };
        } catch (err) {
          return { error: String(err instanceof Error ? err.message : err) };
        }
      });
    case 'wordInfo':
      // Everything the card shows beyond the dictionary entry: character breakdown,
      // example sentences and the user's own record.
      return Promise.all([dictReady, storeReady, examplesReady]).then(async ([d]) => {
        const word = any.word as string;
        const py = String(any.py ?? '');
        // A long selection (a sentence) lists its words, not every character as well.
        const chars = breakdown(d, word, py.split(/\s+/)).filter((c) => CJK.test(c.ch) && ([...word].length <= 8 || c.depth === 0));
        const record = store.words.get(word) ?? null;
        // Sentences come pre-split into words so every word in the card is clickable and colored.
        // Bundled sentences first, then ones Gemini wrote on request; minus any you deleted.
        const got = await browser.storage.local.get(['gex:' + word, 'exh:' + word, 'sav:' + word]);
        const savedList = (got['sav:' + word] as SavedSentence[] | undefined) ?? [];
        const saved = savedList.map((x) => x.zh);
        const hidden = new Set((got['exh:' + word] as string[] | undefined) ?? []);
        const gex = (got['gex:' + word] as [string, string][] | undefined) ?? [];
        const ex = examples.pick(word, d, (w) => store.words.get(w)?.s, gex, hidden, new Set(saved));
        // A saved example shows the English you gave it.
        for (const x of ex) {
          const mineEn = savedList.find((y) => y.zh === x.zh)?.en;
          if (mineEn) x.en = mineEn;
        }
        // Where you met it: the last real sentences with the word in them, without page-title clutter.
        const seen = (record ? withSurface(record, d.get(word)).ctx : [])
          .map((c) => {
            const [zh, ...en] = metSentence(c, word, 120).split(' — ');
            return { c, zh, en: en.join(' — ') };
          })
          .filter(({ zh }) => zh)
          // The same line met twice (e.g. a replayed caption with a different tail) is one sentence.
          .filter(({ zh }, i, all) => all.findIndex((x) => x.zh === zh) === i)
          .slice(0, 3)
          .map(({ c, zh, en }) => ({ ...c, zh, en, toks: d.segment(zh) }));
        // Your saved sentences that aren't among the examples (met ones, often trimmed).
        const shown = new Set(ex.map((x) => x.zh));
        const mine = savedList.filter((x) => !shown.has(x.zh)).map((x) => ({ zh: x.zh, en: x.en, from: x.from, toks: d.segment(x.zh) }));
        return { chars, examples: ex, seen, record, saved, mine };
      });
    case 'glosses':
      return dictReady.then((d) => {
        const out: Record<string, { py: string; g: string; zipf: number }> = {};
        for (const w of any.words as string[]) {
          const e = d.get(w)[0];
          if (e) out[w] = { py: e.tw || e.py, g: shortGloss(e), zipf: e.zipf };
        }
        return out;
      });
    case 'gemini':
      return getSettings().then(async (st) => {
        if (!st.geminiKey) return { error: 'Add your Gemini API key in Settings first.' };
        const videoId = String(any.videoId);
        const tab = sender.tab?.id;
        try {
          return await keepAlive(geminiTranscribe(videoId, st.geminiKey, st.geminiModel || DEFAULT_SETTINGS.geminiModel, Number(any.duration), (p) => {
            if (tab != null) browser.tabs.sendMessage(tab, { type: 'geminiProgress', videoId, ...p }).catch(() => {});
          }));
        } catch (e) {
          return { error: String(e instanceof Error ? e.message : e) };
        }
      });
    case 'geminiForget':
      // Drop a saved Gemini transcript (and any saved parts) so the next request starts fresh.
      return storedKeys(`gemc:${any.videoId}:`).then((parts) => browser.storage.local.remove(['gem:' + any.videoId, ...parts]).then(() => true));
    case 'geminiCached':
      return browser.storage.local.get('gem:' + any.videoId).then((r) => r['gem:' + any.videoId] ?? null);
    case 'entries':
      return dictReady.then((d) => d.get(any.word as string));
  }
  return undefined;
});

/** Download through the browser's save-as dialog; true once the file is saved, false if canceled. */
async function saveAs(url: string, filename: string): Promise<boolean> {
  let id: number;
  try {
    id = await browser.downloads.download({ url, filename, saveAs: true });
  } catch {
    return false; // Firefox: the dialog was canceled
  }
  // Chrome starts the download before its dialog; a cancel shows up as an interruption.
  return new Promise((ok) => {
    const done = (d: browser.downloads._OnChangedDownloadDelta) => {
      if (d.id !== id || !d.state || d.state.current === 'in_progress') return;
      browser.downloads.onChanged.removeListener(done);
      ok(d.state.current === 'complete');
    };
    browser.downloads.onChanged.addListener(done);
  });
}
