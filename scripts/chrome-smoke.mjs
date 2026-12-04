// Smoke test of the Chrome build in headless Chromium (Playwright):
//   node scripts/chrome-smoke.mjs [dist-chrome] [screenshot-dir]
// Checks: the service worker starts without errors, the context-menu item exists, hover
// lookup opens the card on tests/fixtures/page.html and 1/2/3 stamp the word, the options and
// toolbar pages load, the website's word list (site/public, served under the CSP in _headers)
// reads the list from the extension, and the YouTube mock (tests/youtube-mock) gets our
// subtitles through the MAIN-world caption hook.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(require.resolve('playwright', { paths: [process.env.NODE_PATH ?? '', '/opt/node-tools/node_modules'] })));
}

const ext = resolve(process.argv[2] ?? 'dist-chrome');
const shots = process.argv[3] ? resolve(process.argv[3]) : '';
if (shots) mkdirSync(shots, { recursive: true });
const results = [];
const ok = (name, pass, detail = '') => {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The test page, over http://localhost.
const fixture = readFileSync('tests/fixtures/page.html');
const web = createServer((_, res) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fixture));
await new Promise((r) => web.listen(0, '127.0.0.1', r));
const webUrl = `http://localhost:${web.address().port}/page.html`;

// The YouTube stand-in; www.youtube.com is routed to it below.
const ytPort = 18800 + Math.floor(Math.random() * 1000);
const yt = spawn('python3', ['tests/youtube-mock/server.py', String(ytPort)], { stdio: ['ignore', 'pipe', 'inherit'] });
let ytLog = '';
yt.stdout.on('data', (d) => (ytLog += d));

const profile = mkdtempSync(join(tmpdir(), 'cb-chrome-'));
const context = await chromium.launchPersistentContext(profile, {
  // The full Chromium (not the headless shell, which can't load extensions), in its new headless mode.
  channel: 'chromium',
  headless: true,
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const errors = [];
context.on('weberror', (e) => errors.push(`page: ${e.error().message}`));

try {
  // Service worker.
  let [sw] = context.serviceWorkers();
  sw ??= await context.waitForEvent('serviceworker', { timeout: 15000 });
  const swErrors = [];
  sw.on('console', (m) => m.type() === 'error' && swErrors.push(m.text()));
  const id = new URL(sw.url()).host;
  ok('service worker starts', /background\.js$/.test(sw.url()), sw.url());
  const menu = await sw.evaluate(
    () => new Promise((r) => setTimeout(() => chrome.contextMenus.update('cb-lookup', {}, () => r(chrome.runtime.lastError?.message ?? 'ok')), 500)),
  );
  ok('context-menu item registered', menu === 'ok', menu);

  // A fresh install opens How it works (#welcome) in a tab of its own. Wait for it and close it: left
  // alone it comes to the front in the middle of the hover checks below.
  const isWelcome = (p) => /\/brain\/guide#welcome/.test(p.url());
  let welcome = context.pages().find(isWelcome);
  for (let i = 0; i < 40 && !welcome; i++) {
    await sleep(250);
    welcome = context.pages().find(isWelcome);
  }
  ok('a fresh install opens How it works', !!welcome, welcome?.url() ?? 'no tab');
  await welcome?.close();

  // Hover lookup and the 1/2/3 shortcuts.
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`page console: ${m.text()}`));
  await page.goto(webUrl);
  await page.waitForFunction(() => document.querySelector('chinese-brain-popup') || document.readyState === 'complete');
  await sleep(1500); // the dictionary loads in the worker
  const word = '捷運';
  const at = await page.evaluate((w) => {
    const p = document.getElementById('p1').firstChild;
    const i = p.data.indexOf(w);
    const r = document.createRange();
    r.setStart(p, i);
    r.setEnd(p, i + 1);
    const b = r.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, word);
  // The card lives in a closed shadow root: it is showing when the page finds its host just above or below the word.
  const cardShown = () =>
    page.evaluate(({ x, y }) => [60, 100, -60, -100].some((dy) => document.elementFromPoint(x, y + dy)?.tagName === 'CHINESE-BRAIN-POPUP'), at);
  let shown = false;
  for (let i = 0; i < 10 && !shown; i++) {
    await page.mouse.move(10, 10); // blank margin
    // Straight to the word: a path in steps crosses a word on the line above, whose card then
    // opens first and (by design) keeps the text between it and its word quiet.
    await page.mouse.move(at.x, at.y);
    for (let j = 0; j < 10 && !shown; j++) {
      await sleep(200);
      shown = await cardShown();
    }
  }
  if (shots) await page.screenshot({ path: join(shots, 'hover.png') });
  ok('hover lookup shows the card', shown);
  const statusOf = () => sw.evaluate((w) => chrome.storage.local.get('w:' + w).then((r) => r['w:' + w]?.s ?? null), word);
  for (const [key, want] of [['1', 'fresh'], ['2', 'learning'], ['3', 'known']]) {
    await page.keyboard.press(key);
    let got = null;
    for (let i = 0; i < 20 && got !== want; i++) {
      await sleep(150);
      got = await statusOf();
    }
    ok(`key ${key} stamps ${word} ${want}`, got === want, `stored: ${got}`);
  }
  if (shots) await page.screenshot({ path: join(shots, 'stamped.png') });

  // The website's word list, from site/public with the site's headers, talking to the extension.
  const site = 'https://chinese.cristianbagrin.com';
  const csp = readFileSync('site/public/_headers', 'utf8').match(/Content-Security-Policy: (.*)/)[1];
  const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
  await context.route(`${site}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = ['', '.html'].map((x) => join('site/public', path + x)).find((f) => existsSync(f) && !f.endsWith('/'));
    if (!file || path.startsWith('/api/')) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not_found"}' });
    route.fulfill({ status: 200, headers: { 'Content-Type': types[file.split('.').pop()] ?? 'application/octet-stream', 'Content-Security-Policy': csp }, body: readFileSync(file) });
  });
  {
    const p = await context.newPage();
    const pageErrors = [];
    p.on('pageerror', (e) => pageErrors.push(e.message));
    p.on('console', (m) => /Content Security Policy/.test(m.text()) && pageErrors.push(m.text()));
    await p.goto(`${site}/brain/dashboard`);
    await p.waitForSelector('#app:not([hidden])', { timeout: 8000 }).catch(() => {});
    const source = await p.evaluate(() => document.getElementById('source')?.textContent ?? '');
    ok('website word list reads the extension', /This browser/.test(source), source || 'no source');
    await p.getByText('Known', { exact: true }).first().click().catch(() => {});
    await sleep(500);
    ok(`website word list shows ${word} under Known`, (await p.evaluate(() => document.body.innerText)).includes(word));
    if (shots) await p.screenshot({ path: join(shots, 'dashboard.png'), fullPage: true });
    ok('website pages run under their CSP', !pageErrors.length, pageErrors.join('; '));
    await p.close();
  }

  // How it works: the extension (not the demo) runs the card there, and the steps tick as you go.
  {
    const p = await context.newPage();
    await p.goto(`${site}/brain/guide`);
    await sleep(1500);
    const live = await p.evaluate(() => getComputedStyle(document.querySelector('.mode.live')).display !== 'none');
    ok('How it works knows the extension is there', live);
    const box = await p.evaluate(() => {
      const el = document.querySelector('.try .w[data-w="車站"]');
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    const ticked = async (q) => {
      for (let i = 0; i < 20; i++) {
        if (await p.evaluate((q) => document.querySelector(`[data-q="${q}"]`).classList.contains('done'), q)) return true;
        await sleep(150);
      }
      return false;
    };
    let card = false;
    for (let i = 0; i < 6 && !card; i++) {
      await p.mouse.move(10, 10);
      await p.mouse.move(box.x, box.y);
      card = await ticked('card');
    }
    ok('hovering on How it works ticks its first step', card);
    await p.keyboard.press('2');
    ok('stamping there ticks the second', await ticked('stamp'));
    ok('no demo card while the extension runs', await p.evaluate(() => document.querySelector('.dcard')?.hidden !== false));
    if (shots) await p.screenshot({ path: join(shots, 'guide.png') });
    await p.close();
  }

  // Extension pages.
  for (const name of ['options', 'action']) {
    const p = await context.newPage();
    const pageErrors = [];
    p.on('pageerror', (e) => pageErrors.push(e.message));
    await p.goto(`chrome-extension://${id}/${name}.html`);
    await sleep(1500);
    const text = (await p.evaluate(() => document.body.innerText)).trim();
    if (shots) await p.screenshot({ path: join(shots, `${name}.png`), fullPage: name !== 'action' });
    ok(`${name} page opens`, !pageErrors.length && text.length > 20, pageErrors.join('; ') || `${text.length} chars`);
    if (name === 'action') {
      // "↓ New": what changed since the last download, saved by the worker.
      const before = await p.evaluate(() => document.getElementById('newN').textContent);
      const saved = await p.evaluate(() => chrome.runtime.sendMessage({ type: 'downloadNew' }).catch((e) => String(e)));
      const left = await p.evaluate(() => chrome.runtime.sendMessage({ type: 'newCount' }));
      ok('toolbar menu downloads the new words', Number(before) >= 2 && saved === true && left === 0, `${before} new, ${saved}, ${left} left`);
    }
    if (name === 'options') {
      // Audio comes back as base64 on Chrome (its messages are JSON); needs translate.google.com.
      const tts = await p.evaluate(() => chrome.runtime.sendMessage({ type: 'tts', engine: 'google', text: '你好' }));
      if (tts?.error) console.log(`SKIP  Google voice (${tts.error})`);
      else {
        const decoded = await p.evaluate(async (b64) => {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          return (await new AudioContext().decodeAudioData(bytes.buffer)).duration;
        }, tts.audio);
        ok('Google voice audio arrives as base64 and decodes', decoded > 0.2, `${tts.audio.length} chars, ${decoded.toFixed(2)} s`);
      }
    }
    await p.close();
  }

  // The worker is stopped (Chrome does this after 30 idle seconds): lookups still work.
  await sw.evaluate(() => (self.__smokeMarker = 1));
  const cdp = await context.newCDPSession(page);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await sleep(1000);
  await page.keyboard.press('Escape');
  const probe = await context.newPage();
  await probe.goto(`chrome-extension://${id}/options.html`);
  const after = await probe.evaluate(() => chrome.runtime.sendMessage({ type: 'lookup', text: '泡麵' }));
  const rec = await probe.evaluate((w) => chrome.runtime.sendMessage({ type: 'getWord', word: w }), word);
  ok('after the worker restarts: lookup and word store work', after?.[0]?.word === '泡麵' && rec?.s === 'known', `${after?.[0]?.word}, ${rec?.s}`);
  await probe.close();
  // the stopped worker's handle can still be listed: take the newest one that answers. Playwright may not attach to the
  // restarted worker at all; then the old handle no longer answering is the proof that it stopped.
  let marker = null, found = false;
  const live = [...context.serviceWorkers()].reverse();
  try {
    live.unshift(await context.waitForEvent('serviceworker', { timeout: 3000 }));
  } catch {}
  for (const w of live) {
    try {
      marker = await w.evaluate(() => self.__smokeMarker ?? null);
      sw = w;
      found = true;
      break;
    } catch {}
  }
  ok('the worker really was restarted', marker === null, found ? 'marker gone' : 'old worker gone');
  sw.on('console', (m) => m.type() === 'error' && swErrors.push(m.text()));

  // YouTube: subtitles from captions captured by the MAIN-world hook.
  await context.route(/^https:\/\/www\.youtube\.com\//, async (route) => {
    const u = new URL(route.request().url());
    try {
      const res = await fetch(`http://127.0.0.1:${ytPort}${u.pathname}${u.search}`);
      await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
    } catch {
      await route.abort();
    }
  });
  const ytPage = await context.newPage();
  ytPage.on('console', (m) => m.type() === 'error' && !/v\.webm|Failed to load resource/.test(m.text()) && errors.push(`yt console: ${m.text()}`));
  await ytPage.goto('https://www.youtube.com/watch?v=TEST');
  const subsOn = await ytPage
    .waitForFunction(() => document.documentElement.classList.contains('cb-subs-on'), null, { timeout: 15000 })
    .then(() => true, () => false);
  ok('YouTube mock: player asked for the Chinese track (setOption via page hook)', await ytPage.evaluate(() => (window.__setOption ?? []).some((t) => t.includes('zh'))));
  ok('YouTube mock: timedtext fetched', /TIMEDTEXT .*lang=zh/.test(ytLog));
  ok('YouTube mock: our subtitles are on', subsOn);
  await sleep(1500);
  const nativeHidden = await ytPage.evaluate(() => getComputedStyle(document.querySelector('.ytp-caption-window-container')).display === 'none');
  ok('YouTube mock: native captions hidden (scripting.insertCSS)', nativeHidden);
  const trFetched = /TIMEDTEXT .*tlang=en/.test(ytLog);
  ok('YouTube mock: English translation track fetched', trFetched);
  if (shots) await ytPage.screenshot({ path: join(shots, 'youtube.png') });
  // The panel behind the 中 switch.
  await ytPage.hover('#movie_player [data-cb-own]');
  await sleep(300);
  if (shots) await ytPage.screenshot({ path: join(shots, 'youtube-panel.png') });

  ok('no service-worker errors', !swErrors.length, swErrors.join(' | '));
  ok('no page errors', !errors.length, errors.join(' | '));
} finally {
  await context.close();
  yt.kill();
  web.close();
  rmSync(profile, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nall ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
