import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPrompt, forDrawer, STYLE, GEMINI_DRAWER, DRAWERS } from '../site/src/cbp/cards.ts';

test('a scene, its line and the fixed look make the picture prompt', () => {
  const p = drawPrompt('A man at an ATM clutches his hair.', '「又忘了喔？」');
  assert.match(p, /^A man at an ATM clutches his hair\. One of them says "又忘了喔？"/);
  assert.ok(p.endsWith(STYLE));
  assert.match(drawPrompt('Two friends wait.', ''), /No text, letters or numbers anywhere\./);
});

test('only drawers that write Chinese get the spoken line', () => {
  const p = drawPrompt('A man at an ATM clutches his hair.', '又忘了喔？');
  assert.equal(forDrawer(p, DRAWERS[0]), p); // MAI writes it
  assert.equal(forDrawer(p, GEMINI_DRAWER), p);
  const klein = forDrawer(p, 'workers-ai:@cf/black-forest-labs/flux-2-klein-9b');
  assert.doesNotMatch(klein, /又忘了/);
  assert.match(klein, /No text, letters or numbers anywhere\./);
  assert.ok(klein.endsWith(STYLE));
});

import { drawings } from '../site/src/cbp/cards.ts';
/** A pretend Worker: one docs row in memory, Claude and the drawers answered by BRAINS (as staging borrows them). */
function fakeEnv(plan: Record<string, unknown> | null) {
  const rows = new Map<string, string>();
  if (plan) rows.set('pics', JSON.stringify(plan));
  const drawn: { model: string; prompt: string }[] = [];
  const stmt = (sql: string) => {
    let args: unknown[] = [];
    const s = {
      bind: (...v: unknown[]) => ((args = v), s),
      first: async () => (/SELECT data FROM docs/.test(sql) && rows.has('pics') ? { data: rows.get('pics') } : null),
      run: async () => (/INSERT INTO docs/.test(sql) && rows.set('pics', String(args[1])), {}),
      all: async () => ({ results: [] }),
    };
    return s;
  };
  const env = {
    CBP: { prepare: stmt },
    FILES: { put: async () => ({}), get: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => ({}) },
    BRAINS: {
      text: async () => ({ text: JSON.stringify({ query: 'atm taiwan', scenes: [{ scene: 'A man at an ATM clutches his hair.', say: '又忘了喔？' }, { scene: 'A woman stares at a locked phone.', say: '' }] }), usage: {} }),
      image: async (model: string, prompt: string) => (drawn.push({ model, prompt }), { bytes: new Uint8Array([1, 2, 3]).buffer, type: 'image/png' }),
    },
  };
  return { env, drawn, plan: () => JSON.parse(rows.get('pics')!) };
}

test('with plus.pics on, a word gets two scenes in the fixed look, both drawn by MAI', async () => {
  const f = fakeEnv(null);
  const r = await drawings(f.env as never, { word: '密碼', sentence: '我忘記密碼了', scenes: true });
  assert.equal(r.drawn.length, 2);
  assert.equal(r.query, 'atm taiwan');
  assert.deepEqual(f.drawn.map((d) => d.model), [DRAWERS[0], DRAWERS[0]]);
  assert.ok(f.drawn.every((d) => d.prompt.endsWith(STYLE)));
  assert.equal(f.plan().v, 3);
});

test('an old plan is written again with the switch on, its drawings kept; off, nothing changes', async () => {
  const old = { word: '密碼', query: 'pin', prompts: ['Tactile Taiwanese picture book…'], drawn: ['/api/plus/media/a.png'] };
  const on = fakeEnv(old);
  const r = await drawings(on.env as never, { word: '密碼', scenes: true });
  assert.deepEqual(r.drawn, old.drawn); // nothing redrawn on a plain open
  assert.match(on.plan().prompts[0], /^A man at an ATM/);
  const off = fakeEnv(old);
  await drawings(off.env as never, { word: '密碼' });
  assert.deepEqual(off.plan().prompts, old.prompts);
});

test('a scene drawn in the look Claude picked; an unknown look falls back to brush ink', async () => {
  const { STYLES } = await import('../site/src/cbp/cards.ts');
  assert.ok(drawPrompt('A grandma serves soup.', '', 'pastel').endsWith(STYLES.pastel));
  assert.ok(drawPrompt('A boy writes a letter.', '', 'gouache').endsWith(STYLES.gouache));
  assert.ok(drawPrompt('A man waits.', '', 'anime').endsWith(STYLES.ink));
});
