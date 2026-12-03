#!/usr/bin/env node
// Try the next version before anyone else gets it (his rule since 2026-12-03). Builds it, then opens a browser that
// is separate from your own, with this build in it:
//   npm run try            Chrome (or Firefox when Chrome isn't installed)
//   npm run try -- firefox Firefox: a fresh, throwaway profile with this build already loaded
// Chrome uses its own test profile (~/.chinese-brain-test/chrome), so your real Chrome, its extensions and your Chinese
// Brain words are never touched. The first time only: Developer mode (top right) → Load unpacked → pick dist-chrome.
// After each later build: the ↻ on its card. When it's good, say "publish".
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const hasChrome = process.platform !== 'darwin' || existsSync('/Applications/Google Chrome.app');
const hasFirefox = process.platform !== 'darwin' || existsSync('/Applications/Firefox.app');
const want = process.argv[2] ?? (hasChrome ? 'chrome' : 'firefox');

execSync('npm run build', { cwd: root, stdio: 'inherit' });
console.log(`\nChinese Brain ${version} (not published)\n`);

if (want === 'firefox') {
  if (!hasFirefox) {
    console.log('Firefox isn’t installed. Use `npm run try` for Chrome.');
    process.exit(1);
  }
  spawn('npx', ['web-ext', 'run', '--source-dir', 'dist', '--url', 'https://www.youtube.com', '--url', 'https://chinese.cristianbagrin.com/brain/guide'], { cwd: root, stdio: 'inherit' });
} else {
  const dir = join(root, 'dist-chrome');
  const profile = join(homedir(), '.chinese-brain-test', 'chrome');
  const first = !existsSync(profile);
  mkdirSync(profile, { recursive: true });
  if (process.platform === 'darwin') {
    // -n: a second Chrome, apart from the one you have open; its own profile folder keeps it separate
    execSync(`open -na "Google Chrome" --args --user-data-dir="${profile}" --no-first-run chrome://extensions`);
    if (first) execSync(`open -R "${join(dir, 'manifest.json')}"`);
  }
  console.log(first
    ? `A test Chrome opened. Once only: turn on Developer mode (top right) → Load unpacked → choose\n  ${dir}`
    : 'A test Chrome opened. Click ↻ on the Chinese Brain card to load this build.');
  console.log('If the page is blank, type chrome://extensions in its address bar.');
}
