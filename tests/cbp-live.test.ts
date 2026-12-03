import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matters } from '../site/src/cbp/live.ts';

test('a status change, a deletion and a saved sentence do; a lookup and settings do not', () => {
    const t = 1_000_000;
    assert.equal(matters({ k: 'w:好', v: { updated: t, hist: [{ t: t - 100 }] } }), true); // stamped just now
    assert.equal(matters({ k: 'w:好', v: { updated: t, hist: [{ t: t - 3_600_000 }] } }), false); // looked up again
    assert.equal(matters({ k: 'w:好', v: { updated: t } }), false);
    assert.equal(matters({ k: 'w:好', v: null }), true);
    assert.equal(matters({ k: 'sav:好', v: [] }), true);
    assert.equal(matters({ k: 'settings', v: {} }), false);
    assert.equal(matters({ k: 'gex:x', v: {} }), false);
});
