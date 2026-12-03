import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domainToASCII } from 'node:url';
import { readableHost, splitHost } from '../src/shared/host.ts';

test('website names as people read them', () => {
  for (const name of ['中文.台灣', '中文腦測試網站的名字真的很長很長很長很長.學校.台灣', 'bücher.de', 'пример.рф', 'ex-ample.com'])
    assert.equal(readableHost(domainToASCII(name)), name);
  assert.equal(readableHost('www.example.com'), 'example.com');
  assert.equal(readableHost('xn--zz.example.com'), 'xn--zz.example.com'); // malformed: left as it is
});

test('long names are cut before the website’s own name', () => {
  assert.deepEqual(splitHost('example.com'), ['', 'example.com']);
  assert.deepEqual(splitHost('a.b.news.example.com'), ['a.b.news.', 'example.com']);
  assert.deepEqual(splitHost('www.ntu.edu.tw'), ['', 'ntu.edu.tw']);
  assert.deepEqual(splitHost('cool.ntu.edu.tw'), ['cool.', 'ntu.edu.tw']);
  assert.deepEqual(splitHost(domainToASCII('很長.學校.台灣')), ['很長.', '學校.台灣']);
  assert.deepEqual(splitHost('localhost'), ['', 'localhost']);
});
