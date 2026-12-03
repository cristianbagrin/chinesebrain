// Netflix subtitles end to end in headless Chromium (Playwright), on the Netflix stand-in
// (tests/netflix-mock) routed to https://www.netflix.com. Needs a test build, whose background
// may download subtitles from the stand-in (real builds only from Netflix's CDN):
//   CB_TEST=1 npm run build && node scripts/netflix-smoke.mjs [dist-chrome] [screenshot-dir]; npm run build
// Checks: the MAIN-world hook copies the tracks out of the manifest and widens the manifest
// request, our two lines show with Netflix's own hidden, the line follows the video, hovering a
// word opens the card and clicking stamps it Fresh, line keys seek through Netflix's player API
// (never video.currentTime), the 中 switch and panel, the transcript, a title change in the
// single-page app, and a Chinese track that is only filled in once chosen.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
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

const port = 18900 + Math.floor(Math.random() * 1000);
const server = spawn('python3', ['tests/netflix-mock/server.py', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
let log = '';
server.stdout.on('data', (d) => (log += d));
await sleep(500);

const profile = mkdtempSync(join(tmpdir(), 'cb-netflix-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1280, height: 720 },
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--autoplay-policy=no-user-gesture-required'],
});
const errors = [];
context.on('weberror', (e) => errors.push(`page: ${e.error().message}`));

// What our shadow roots show (test builds open them).
const subs = (page) =>
  page.evaluate(() => {
    const r = document.getElementById('cb-subs')?.shadowRoot;
    const zh = r?.querySelector('.zh')?.cloneNode(true);
    zh?.querySelectorAll('rt').forEach((x) => x.remove());
    return { zh: zh?.textContent ?? '', tr: r?.querySelector('.tr')?.textContent ?? '', hidden: document.getElementById('cb-subs')?.hidden ?? true };
  });

try {
  let [sw] = context.serviceWorkers();
  sw ??= await context.waitForEvent('serviceworker', { timeout: 15000 });
  const swErrors = [];
  sw.on('console', (m) => m.type() === 'error' && swErrors.push(m.text()));
  // A fresh install opens the guide; close it.
  await sleep(1500);
  for (const p of context.pages()) if (/guide/.test(p.url())) await p.close();

  await context.route(/^https:\/\/www\.netflix\.com\//, async (route) => {
    const u = new URL(route.request().url());
    try {
      const res = await fetch(`http://127.0.0.1:${port}${u.pathname}${u.search}`);
      await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
    } catch {
      await route.abort();
    }
  });

  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && !/v\.webm|Failed to load resource/.test(m.text()) && errors.push(`console: ${m.text()}`));
  await page.goto('https://www.netflix.com/watch/81234567');
  const on = await page
    .waitForFunction(() => document.documentElement.classList.contains('cb-subs-on'), null, { timeout: 15000 })
    .then(() => true, () => false);
  ok('our subtitles are on', on);
  const req = await page.evaluate(() => window.__manifestReq ?? '');
  ok('manifest request asks for text subtitles and every language', /webvtt-lssdh-ios8/.test(req) && /dfxp-ls-sdh/.test(req) && /"showAllSubDubTracks":true/.test(req));
  ok('Chinese DFXP downloaded (not the forced or Simplified track)', /SUBS \/nf-subs\/zh-Hant\.dfxp\.xml\?dfxp-ls-sdh/.test(log), log.split('\n').filter((l) => l.startsWith('SUBS')).join(', '));
  ok('English WebVTT downloaded for the second line', /SUBS \/nf-subs\/en\.vtt\?webvtt-lssdh-ios8/.test(log));
  await sleep(800);
  ok('Netflix subtitles hidden', await page.evaluate(() => getComputedStyle(document.querySelector('.player-timedtext')).visibility === 'hidden'));

  // The line follows the video: seek through the player API, read our line.
  const at = async (sec) => {
    await page.evaluate((s) => window.netflix.appContext.state.playerApp.getAPI().videoPlayer.getVideoPlayerBySessionId('watch-1').seek(s * 1000), sec);
    await sleep(400);
    return subs(page);
  };
  await page.evaluate(() => document.querySelector('video').pause());
  let s = await at(3);
  ok('line at 0:03', s.zh.includes('大家好') && /Welcome to Taipei/.test(s.tr), `${s.zh} / ${s.tr}`);
  s = await at(16);
  ok('line at 0:16', s.zh.includes('捷運站') && /scooter/.test(s.tr), `${s.zh} / ${s.tr}`);
  s = await at(9);
  ok('two-line cue in one line', s.zh.includes('夜市') && s.zh.includes('哪裡'), s.zh);
  if (shots) await page.screenshot({ path: join(shots, 'netflix.png') });

  // Hover a word: the card. Click: stamped Fresh.
  const word = await page.evaluateHandle(() => [...document.getElementById('cb-subs').shadowRoot.querySelectorAll('.tok')].find((t) => [...t.childNodes].concat([...t.querySelectorAll('ruby')].flatMap((r) => [...r.childNodes])).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').includes('夜市')));
  const box = await word.asElement().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await sleep(700);
  const card = await page.evaluate(() => !!document.querySelector('chinese-brain-popup'));
  ok('hovering a word opens the card', card);
  if (shots) await page.screenshot({ path: join(shots, 'netflix-card.png') });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(700);
  const status = await sw.evaluate(() => chrome.storage.local.get('w:夜市').then((x) => x['w:夜市']?.s ?? null));
  ok('clicking a word stamps it Fresh', status === 'fresh', String(status));
  const ctx = await sw.evaluate(() => chrome.storage.local.get('w:夜市').then((x) => (x['w:夜市']?.ctx ?? []).find((c) => c.src === 'nf') ?? null));
  ok('the sentence is kept with the Netflix title, address and time', ctx?.src === 'nf' && /netflix\.com\/watch\/81234567$/.test(ctx?.url) && ctx?.t === 8 && /颱風夜市/.test(ctx?.title ?? ''), JSON.stringify(ctx));
  await page.keyboard.press('Escape');
  await page.mouse.move(5, 5);
  await sleep(500);

  // Line keys: through Netflix's player, never video.currentTime.
  const seeksBefore = await page.evaluate(() => window.__seeks.length);
  await page.keyboard.press('d');
  await sleep(400);
  s = await subs(page);
  ok('D: next line', s.zh.includes('颱風'), s.zh);
  await page.keyboard.press('a');
  await sleep(400);
  s = await subs(page);
  ok('A: previous line', s.zh.includes('夜市'), s.zh);
  const seeks = await page.evaluate(() => ({ api: window.__seeks.length, direct: window.__directSeeks }));
  ok('seeks go through the player API only', seeks.api >= seeksBefore + 2 && seeks.direct === 0, JSON.stringify(seeks));

  // Pronunciation over the words (注音 by default), P turns it off and on.
  const rts = () => page.evaluate(() => document.getElementById('cb-subs').shadowRoot.querySelectorAll('rt').length);
  const rt0 = await rts();
  await page.keyboard.press('p');
  await sleep(400);
  const rt1 = await rts();
  await page.keyboard.press('p');
  await sleep(400);
  ok('pronunciation over the words; P toggles it', rt0 > 0 && rt1 === 0 && (await rts()) === rt0, `${rt0} → ${rt1}`);

  // Transcript (E).
  await page.keyboard.press('e');
  await sleep(500);
  const lines = await page.evaluate(() => document.getElementById('cb-transcript')?.shadowRoot?.querySelectorAll('.line').length ?? 0);
  ok('E: transcript over the player', lines === 4, `${lines} lines`);
  if (shots) await page.screenshot({ path: join(shots, 'netflix-transcript.png') });
  await page.keyboard.press('e');

  // The 中 switch shows with Netflix's controls; its panel; switching off brings Netflix's back.
  await page.mouse.move(600, 300, { steps: 3 });
  await sleep(1300);
  const sw1 = await page.evaluate(() => !document.getElementById('cb-switch')?.hidden);
  ok('switch shows with the controls', sw1);
  await page.hover('#cb-switch');
  await sleep(400);
  const panel = await page.evaluate(() => document.getElementById('cb-panel')?.shadowRoot?.querySelector('.panel')?.textContent ?? '');
  ok('panel shows coverage and the line tools', /known/.test(panel) && /Loop/.test(panel), panel.slice(0, 60));
  if (shots) await page.screenshot({ path: join(shots, 'netflix-panel.png') });
  await page.click('#cb-switch');
  await sleep(600);
  s = await subs(page);
  const nativeBack = await page.evaluate(() => getComputedStyle(document.querySelector('.player-timedtext')).visibility !== 'hidden');
  ok('switch off: ours hidden, Netflix subtitles back', s.hidden && nativeBack);
  await page.click('#cb-switch');
  await page.mouse.move(5, 5);
  await sleep(4500);
  const sw2 = await page.evaluate(() => document.getElementById('cb-switch')?.hidden);
  ok('switch hides with the controls', sw2 === true);

  // Single-page navigation to another title whose Chinese track is filled in only once chosen.
  log = '';
  await page.evaluate(() => {
    history.pushState({}, '', '/watch/81234999?unhydrated=1');
  });
  await page.evaluate(() => {
    // What Netflix does on a new title: a new manifest, Chinese without addresses.
    fetch('/manifest.json?hydrated=0&id=81234999').then((r) => r.text()).then((t) => JSON.parse(t));
  });
  const switched = await page
    .waitForFunction(() => window.__textTrack === 'T:6:0;1;zh-Hant;0;0;0;', null, { timeout: 8000 })
    .then(() => true, () => false);
  ok('an unfilled Chinese track is chosen in the player', switched);
  const loaded = await page
    .waitForFunction(() => !document.getElementById('cb-subs').hidden, null, { timeout: 8000 })
    .then(() => true, () => false);
  await sleep(500);
  ok('then its subtitles load for the new title', loaded && /SUBS \/nf-subs\/zh-Hant/.test(log));

  // A title without Chinese subtitles: nothing shows, the panel says so.
  await page.goto('https://www.netflix.com/watch/81230000?nozh=1');
  await sleep(2500);
  s = await subs(page);
  ok('no Chinese track: nothing of ours shows', s.hidden && !(await page.evaluate(() => document.documentElement.classList.contains('cb-subs-on'))));
  await page.mouse.move(600, 300, { steps: 3 });
  await sleep(1200);
  await page.hover('#cb-switch');
  await sleep(400);
  const none = await page.evaluate(() => document.getElementById('cb-panel')?.shadowRoot?.querySelector('.panel')?.textContent ?? '');
  ok('panel: no Chinese subtitles', /No Chinese subtitles/.test(none), none.slice(0, 60));

  ok('no service-worker errors', !swErrors.length, swErrors.join(' | '));
  ok('no page errors', !errors.length, errors.join(' | '));
} finally {
  await context.close();
  server.kill();
  rmSync(profile, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass).length;
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nall ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
