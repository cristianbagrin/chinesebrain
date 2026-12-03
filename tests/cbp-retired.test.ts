import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Queue, type Entry } from '../site/src/cbp/engine.ts';

test('a retired source tag (Lexirise) is dropped and the queue marked changed', () => {
  const q = new Queue('# Learn next\n\n## Life\n- 指 · zhǐ · to mean · 11.6 · Lexirise, +3, Brain\n- 付 · fù · to pay · 6.0 · Lexirise\n');
  const life = q.sections.find((s) => s[0] === "Life")![2] as Entry[];
  assert.deepEqual(life[0].sources, ['+3', 'Brain']);
  assert.deepEqual(life[1].sources, []);
  assert.equal(q.changed, true);
});
