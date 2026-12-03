// Key names follow the computer (Alt on Windows and Linux, ⌥ Option on a Mac): every name comes from
// src/shared/keys.ts (the website through site/src/keys.ts). This fails when a user-facing string or page names a
// modifier key by hand.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { combo, isMac, keyText, shortcutText } from '../src/shared/keys.ts';

const ROOT = join(import.meta.dirname, '..');

test('key names on a Mac and elsewhere', () => {
  assert.equal(keyText('alt', true), '⌥ Option');
  assert.equal(keyText('alt', false), 'Alt');
  assert.equal(keyText('mod', true), '⌘ Command');
  assert.equal(keyText('mod', false), 'Ctrl');
  assert.equal(keyText('shift', true), '⇧ Shift');
  assert.equal(keyText('enter', true), 'Return');
  assert.equal(keyText('enter', false), 'Enter');
  assert.equal(combo(['alt', 'shift'], 'c', true), '⌥⇧C');
  assert.equal(combo(['alt', 'shift'], 'c', false), 'Alt+Shift+C');
});

test('browser shortcuts in this computer’s words', () => {
  // Firefox reports "Alt+Shift+C" on every computer; Chrome on a Mac reports "⌥⇧C".
  assert.equal(shortcutText('Alt+Shift+C', true), '⌥⇧C');
  assert.equal(shortcutText('⌥⇧C', true), '⌥⇧C');
  assert.equal(shortcutText('Alt+Shift+C', false), 'Alt+Shift+C');
  // In extension shortcuts, Ctrl is ⌘ Command on a Mac; MacCtrl is the Control key.
  assert.equal(shortcutText('Ctrl+Shift+Y', true), '⌘⇧Y');
  assert.equal(shortcutText('MacCtrl+Shift+Y', true), '⌃⇧Y');
  assert.equal(shortcutText('Ctrl+Shift+Y', false), 'Ctrl+Shift+Y');
  assert.equal(shortcutText('', true), 'not set');
});

test('which computer', () => {
  assert.equal(isMac({ platform: 'MacIntel' }), true);
  assert.equal(isMac({ platform: 'Win32' }), false);
  assert.equal(isMac({ platform: 'Linux x86_64' }), false);
  assert.equal(isMac({ userAgentData: { platform: 'macOS' } }), true);
  assert.equal(isMac({ platform: 'iPad' }), true);
  assert.equal(isMac({}), false);
});

// ---------- No key named by hand ----------

/** Files people read: the extension's code and pages, the website's Chinese Brain pages and scripts. */
const SCAN = ['src', 'static', 'site/src', 'site/public/brain.html', 'site/public/brain', 'site/public/account.html', 'site/public/account.js', 'site/public/404.html'];
/** The helpers themselves, and Plus (/plus), which has its own rebindable KEYS (site/src/cbp/kit/). */
const SKIP = [/^src\/shared\/keys\.ts$/, /^site\/src\/keys\.ts$/, /^site\/src\/cbp\//, /\/vendor\//, /^site\/public\/brain\/[^/]+\.js$/];

function files(p: string): string[] {
  const abs = join(ROOT, p);
  if (statSync(abs).isDirectory()) return readdirSync(abs).flatMap((f) => files(join(p, f)));
  return /\.(ts|html)$/.test(p) && !SKIP.some((r) => r.test(p)) ? [p] : [];
}

/** A key named by hand: Alt, Option, Ctrl, Cmd, Command, ⌥ ⌘ ⌃, a "Shift+" combo, or Enter/Return as a key. */
const NAMED =
  /\bAlt\b|\bOption\b|⌥|⌘|⌃|\bCtrl\b|\bCmd\b|\b(press|hit|tap|hold|holding)\s+(the\s+)?(Command|Control|Shift|Enter|Return)\b|\bShift\s*\+|\b(Enter|Return)\s+(saves|sends|adds|to)\b/;
/** Event key names in code (e.key === 'Alt'), not words on screen. */
const EVENT_KEY = /^(Alt|Shift|Control|Meta|Enter|Escape|CapsLock|Option)$/;

/** String literals of a TypeScript file, comments left out. */
function strings(src: string): string[] {
  const out: string[] = [];
  const re = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
  for (const m of src.matchAll(re)) if (!m[0].startsWith('/')) out.push(m[0].slice(1, -1));
  return out;
}

/** A page's words, with the keys written both ways (data-key) and code left out. */
function pageText(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(\w+)\b[^>]*\bdata-key="[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ');
}

test('no key is named by hand outside the helpers', () => {
  const bad: string[] = [];
  for (const f of SCAN.flatMap(files)) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    const texts = f.endsWith('.html') ? [pageText(src)] : strings(src).filter((s) => !EVENT_KEY.test(s.trim()));
    for (const t of texts) {
      const m = t.match(NAMED);
      if (m) bad.push(`${relative(ROOT, join(ROOT, f))}: “${m[0]}” in ${JSON.stringify(t.slice(Math.max(0, (m.index ?? 0) - 30), (m.index ?? 0) + 40))}`);
    }
  }
  assert.deepEqual(bad, [], 'Use keyText()/keyName() or data-key instead (src/shared/keys.ts, site/src/keys.ts)');
});
