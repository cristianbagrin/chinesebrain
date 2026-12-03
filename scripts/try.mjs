#!/usr/bin/env node
// Try the next version before anyone else gets it (his rule since 2026-12-03). Builds it, then:
//   npm run try           Firefox: a fresh test profile with this build, separate from your own Firefox
//   npm run try -- chrome Chrome: shows the built folder and opens the extensions page; in your test profile, turn on
//                         Developer mode → Load unpacked → pick dist-chrome (once), then the ↻ on its card after each build
// When it's good, say "publish" and the Release workflow sends it to both stores.
import { execSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
execSync('npm run build', { cwd: root, stdio: 'inherit' });
console.log(`\nChinese Brain ${version} (not published)\n`);
if (process.argv[2] === 'chrome') {
  const dir = join(root, 'dist-chrome');
  console.log(`Load unpacked: ${dir}`);
  if (process.platform === 'darwin') {
    execSync(`open -R "${join(dir, 'manifest.json')}"`);
    execSync(`open -a "Google Chrome" "chrome://extensions"`);
  }
} else {
  spawn('npx', ['web-ext', 'run', '--source-dir', 'dist', '--url', 'https://www.youtube.com', '--url', 'https://chinese.cristianbagrin.com/brain/guide'], { cwd: root, stdio: 'inherit' });
}
