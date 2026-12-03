import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pagePrefs } from '../src/shared/page-prefs.ts';

// What our website's first run may change in the extension's Settings (src/content/bridge.ts): only these, only so.

test('the first run may set its few settings to their listed values', () => {
  assert.deepEqual(pagePrefs({ pron: 'pinyin' }), { pron: 'pinyin' });
  assert.deepEqual(pagePrefs({ pinyin: false, translation: 'hide', pageColors: true }), { pinyin: false, translation: 'hide', pageColors: true });
});

test('the Dashboard may turn the stamp sound on or off, and nothing more about sound', () => {
  assert.deepEqual(pagePrefs({ sounds: false }), { sounds: false });
  assert.deepEqual(pagePrefs({ sounds: true, pron: 'zhuyin' }), { sounds: true, pron: 'zhuyin' });
  for (const bad of [{ sounds: 'off' }, { sounds: 0 }, { sounds: null }, { sounds: true, voice: 'x' }, { volume: 0.5 }]) assert.equal(pagePrefs(bad), null, JSON.stringify(bad));
});

test('anything else is refused whole', () => {
  for (const bad of [undefined, null, 'pron', [], {}, { pron: 'wade-giles' }, { geminiKey: 'x' }, { azureKey: '' }, { keys: {} }, { pron: 'pinyin', hoverMode: 'off' }, { pageColors: 'yes' }, { cardSize: 'large' }, { ['__proto__']: 1 }]) {
    assert.equal(pagePrefs(bad), null, JSON.stringify(bad));
  }
});
