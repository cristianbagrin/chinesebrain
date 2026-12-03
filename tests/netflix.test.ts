import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alignTranslation, cueAt, cueBefore, parseTimedText, ttmlTime } from '../src/subs/cues.ts';
import { isSubtitleHost, pickChinese, pickTranslation, subtitleUrl, TEXT_PROFILES, tracksFromManifest, watchId, widenManifestRequest } from '../src/netflix/tracks.ts';
import { shortSource } from '../src/shared/export.ts';

const fixture = (f: string) => readFileSync(new URL(`./fixtures/netflix/${f}`, import.meta.url), 'utf8');
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.001, `${a} ≈ ${b}`);

test('Netflix DFXP (ticks): times, <br/> lines, entities, sound-only lines dropped', () => {
  const cues = parseTimedText(fixture('zh-Hant.dfxp.xml'));
  assert.deepEqual(
    cues.map((c) => c.text),
    ['大家好，歡迎來到台北', '-你要去哪裡？ -我要去夜市吃滷肉飯。', '颱風要來了，記得買泡麵&礦泉水', '我騎機車去捷運站'],
  );
  close(cues[0].start, 2.002);
  close(cues[0].end, 4.504);
  close(cues[1].start, 8.175);
  close(cues[3].end, 18.002);
});

test('IMSC (clock times, dur, frames at 23.976 fps)', () => {
  const cues = parseTimedText(fixture('zh-Hant.imsc.xml'));
  assert.equal(cues.length, 3);
  close(cues[0].start, 2.002);
  close(cues[1].end, 8.175 + 3.161);
  close(cues[2].start, 11 + 12 / (24000 / 1001));
  close(cues[2].end, 14 + 16 / (24000 / 1001));
});

test('TTML time expressions', () => {
  close(ttmlTime('60060000t', 1e7, 30), 6.006);
  close(ttmlTime('1.5s', 1, 30), 1.5);
  close(ttmlTime('900ms', 1, 30), 0.9);
  close(ttmlTime('48f', 1, 24), 2);
  close(ttmlTime('01:02:03.5', 1, 30), 3723.5);
  assert.ok(Number.isNaN(ttmlTime('soon', 1, 30)));
});

test('ruby text is left out; CRLF files parse', () => {
  const ttml =
    '<?xml version="1.0"?>\r\n<tt xmlns="http://www.w3.org/ns/ttml" xmlns:tts="http://www.w3.org/ns/ttml#styling" ttp:tickRate="10000000">\r\n<body><div>\r\n' +
    '<p begin="10000000t" end="20000000t"><span tts:ruby="container"><span tts:ruby="base">台北</span><span tts:ruby="text">ㄊㄞˊ ㄅㄟˇ</span></span>到了</p>\r\n' +
    '</div></body></tt>';
  assert.deepEqual(parseTimedText(ttml).map((c) => c.text), ['台北到了']);
});

test('Netflix WebVTT: cue settings, <c.bg_transparent>, &lrm;, two-line cues', () => {
  const cues = parseTimedText(fixture('en.vtt'));
  assert.deepEqual(cues.map((c) => c.text), [
    'Hello, everyone. Welcome to Taipei.',
    '-Where are you going? -To the night market for braised pork rice.',
    'A typhoon is coming. Buy instant noodles & water.',
    'I ride my scooter to the MRT station.',
  ]);
  close(cues[1].end, 11.336);
  // CRLF line ends parse the same.
  assert.equal(parseTimedText(fixture('en.vtt').replace(/\n/g, '\r\n')).length, 4);
});

test('timing: the Chinese line at each moment, the English beside it, line stepping', () => {
  const zh = parseTimedText(fixture('zh-Hant.dfxp.xml'));
  const en = parseTimedText(fixture('en.vtt'));
  assert.equal(cueAt(zh, 1), -1);
  assert.equal(cueAt(zh, 3), 0);
  assert.equal(cueAt(zh, 6), -1); // the dropped "（雨聲）" leaves a gap
  assert.equal(cueAt(zh, 9), 1);
  assert.equal(cueAt(zh, 17.9), 3);
  assert.equal(cueBefore(zh, 7), 0);
  assert.deepEqual(alignTranslation(zh, en), [
    'Hello, everyone. Welcome to Taipei.',
    '-Where are you going? -To the night market for braised pork rice.',
    'A typhoon is coming. Buy instant noodles & water.',
    'I ride my scooter to the MRT station.',
  ]);
});

test('manifest: text tracks with their addresses; image, none and empty downloads handled', () => {
  const m = tracksFromManifest(JSON.parse(fixture('manifest.json')))!;
  assert.equal(m.movieId, '81234567');
  assert.deepEqual(m.tracks.map((t) => t.lang), ['en', 'en', 'zh-Hans', 'zh-Hant', 'zh-Hant', 'ja']);
  const hant = m.tracks[4];
  assert.equal(hant.id, 'T:6:0;1;zh-Hant;0;0;0;');
  assert.deepEqual(Object.keys(hant.urls).sort(), ['dfxp-ls-sdh', 'imsc1.1']); // no picture subtitles
  assert.match(m.tracks[2].urls['dfxp-ls-sdh'], /t=HANS$/); // older downloadUrls shape
  assert.deepEqual(m.tracks[5].urls, {}); // not hydrated yet
  // Without "result" (an older manifest shape) too, and nothing for other JSON.
  assert.equal(tracksFromManifest(JSON.parse(fixture('manifest.json')).result)?.tracks.length, 6);
  assert.equal(tracksFromManifest({ foo: 1 }), undefined);
  assert.equal(tracksFromManifest('timedtexttracks'), undefined);
});

test('track choice: Traditional, not forced; English subtitles before CC; best format', () => {
  const m = tracksFromManifest(JSON.parse(fixture('manifest.json')))!;
  const zh = pickChinese(m.tracks)!;
  assert.equal(zh.id, 'T:6:0;1;zh-Hant;0;0;0;');
  assert.match(subtitleUrl(zh)!, /t=HANTDFXP$/); // DFXP before IMSC
  const en = pickTranslation(m.tracks, 'en')!;
  assert.equal(en.kind, 'subtitles');
  assert.match(subtitleUrl(en)!, /t=ENSUBS$/); // WebVTT first
  // Only Simplified: still Chinese. Cantonese last.
  const t = (lang: string, extra = {}) => ({ id: lang, lang, name: lang, kind: 'subtitles', forced: false, urls: { 'dfxp-ls-sdh': 'x' }, ...extra });
  assert.equal(pickChinese([t('en'), t('yue'), t('zh-Hans')])!.lang, 'zh-Hans');
  assert.equal(pickChinese([t('yue'), t('fr')])!.lang, 'yue');
  assert.equal(pickChinese([t('zh-Hant', { forced: true }), t('en')]), undefined);
  // A Traditional track not hydrated yet still wins over Simplified (the player is asked to load it).
  assert.equal(pickChinese([t('zh-Hans'), t('zh-Hant', { urls: {} })])!.lang, 'zh-Hant');
  assert.equal(pickTranslation([t('en', { urls: {} })], 'en'), undefined);
});

test('manifest request: text formats and every language asked for, other JSON untouched', () => {
  const req = {
    version: 2,
    url: 'manifest',
    params: { type: 'standard', viewableId: 81234567, profiles: ['playready-h264mpl30-dash', 'heaac-2-dash', 'imsc1.1'], showAllSubDubTracks: false },
  };
  assert.equal(widenManifestRequest(req), true);
  for (const p of TEXT_PROFILES) assert.ok(req.params.profiles.includes(p), p);
  assert.equal(req.params.profiles.filter((p) => p === 'imsc1.1').length, 1);
  assert.equal(req.params.showAllSubDubTracks, true);
  assert.equal(widenManifestRequest(req), false); // already wide
  const other = { url: '/log', params: { profiles: ['a'] } };
  assert.equal(widenManifestRequest(other), false);
  assert.deepEqual(other.params.profiles, ['a']);
  assert.equal(widenManifestRequest(null), false);
  assert.equal(widenManifestRequest('manifest'), false);
});

test('the background downloads only from Netflix CDN hosts', () => {
  assert.ok(isSubtitleHost('https://ipv4-c012-tpe001-ix.1.oca.nflxvideo.net/?o=1&t=x'));
  assert.ok(!isSubtitleHost('http://ipv4-c012.oca.nflxvideo.net/?o=1'));
  assert.ok(!isSubtitleHost('https://nflxvideo.net.evil.example/'));
  assert.ok(!isSubtitleHost('https://example.com/?nflxvideo.net'));
  assert.ok(!isSubtitleHost('not a url'));
});

test('title ids and short sources', () => {
  assert.equal(watchId('/watch/81234567'), '81234567');
  assert.equal(watchId('/browse'), '');
  assert.equal(shortSource('https://www.netflix.com/watch/81234567', 83.6), 'netflix.com/watch/81234567?t=83');
  assert.equal(shortSource('https://www.netflix.com/browse'), 'netflix.com');
});
