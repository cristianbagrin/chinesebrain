import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Dictionary } from '../src/shared/dict.ts';

// The bundled dictionary reads the Taiwan way and doesn't talk about it (scripts/build_data.py).
const dict = Dictionary.fromTsv(gunzipSync(readFileSync('static/data/dict.tsv.gz')).toString('utf8'));
const gold = readFileSync('tests/fixtures/taiwan-readings.tsv', 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('\t'));
const NOTE = /\b(Taiwan|also|colloquial|Beijing) pr\.|\(Tw\)|\((HK, )?Taiwan\)|Taiwan variant/;

test('gold list: the main reading is the Taiwan one', () => {
  assert.ok(gold.length >= 100, `${gold.length} gold words`);
  const wrong: string[] = [];
  for (const [word, want] of gold) {
    const e = dict.get(word)[0];
    const got = e ? (e.tw || e.py).toLowerCase() : '(missing)';
    if (got !== want) wrong.push(`${word}: ${got}, want ${want}`);
    for (const x of dict.get(word)) assert.doesNotMatch(x.defs.join('/'), NOTE, word);
  }
  assert.deepEqual(wrong, []);
});

test('no definition mentions a Taiwan pronunciation or a (Tw) label', () => {
  const bad = dict.entries.filter((e) => e.defs.some((d) => NOTE.test(d)));
  assert.deepEqual(bad.map((e) => `${e.trad} ${e.defs.join('/')}`).slice(0, 5), []);
});

test('mainland-only words say so and name the Taiwan word', () => {
  const e = dict.get('軟件')[0];
  assert.match(e.defs[0], /^\(mainland China\)/);
  assert.ok(e.defs.some((d) => d.startsWith('Taiwan: 軟體')));
  assert.ok(!dict.get('軟體')[0].defs[0].includes('mainland'));
  assert.equal(dict.get('軟體')[0].defs[0], 'software');
});

test('cross-references read the Taiwan way', () => {
  // "see 星期[xing1 qi1]" would show the mainland reading of a word Taiwan reads xīngqí
  const bad: string[] = [];
  for (const e of dict.entries) {
    for (const d of e.defs) {
      for (const m of d.matchAll(/([^\s\[|,;(/]+)(?:\|[^\s\[,;/]+)?\[([a-zA-Z0-9: ]+)\]/g)) {
        const hit = dict.get(m[1]).filter((x) => x.trad === m[1] && x.py.toLowerCase() === m[2].toLowerCase());
        if (hit.length === 1 && hit[0].tw && hit[0].tw !== m[2].toLowerCase()) bad.push(`${e.trad}: ${m[0]}`);
      }
    }
  }
  assert.deepEqual(bad.slice(0, 5), []);
});
