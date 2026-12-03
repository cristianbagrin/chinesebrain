#!/usr/bin/env node
// Which version each store gives people, against the latest released tag. Run by the daily Store check workflow
// (.github/workflows/store-check.yml) and by hand: `node scripts/store-status.mjs [expected-version]`.
// Exits 1 when a store has been behind the release for more than GRACE_DAYS (a review can take a few days) or when
// Chrome reports a rejected or failed submission: GitHub then emails Chris. Chrome needs the CWS_* secrets (as in
// scripts/cws-publish.mjs); without them only Firefox is checked.
import { createSign } from 'node:crypto';
import { execSync } from 'node:child_process';

const GRACE_DAYS = 3;
const AMO_ID = 'chinese-brain@cristianbagrin';

const sh = (c) => execSync(c, { encoding: 'utf8' }).trim();
let expected = process.argv[2], taggedAt = Date.now();
if (!expected) {
  try {
    const tag = sh("git tag --list 'v*' --sort=-v:refname | head -1");
    expected = tag.slice(1);
    taggedAt = Number(sh(`git log -1 --format=%ct ${tag}`)) * 1000;
  } catch {
    console.error('No release tag found; pass the expected version.');
    process.exit(2);
  }
}
const late = (Date.now() - taggedAt) / 86_400_000 > GRACE_DAYS;
const problems = [];

// Firefox: the public listing's current version
const amo = await fetch(`https://addons.mozilla.org/api/v5/addons/addon/${AMO_ID}/`).then((r) => r.json());
const ff = amo?.current_version?.version ?? null;
console.log(`Firefox Add-ons: ${ff ?? 'unknown'} (expected ${expected})`);
if (ff !== expected && late) problems.push(`Firefox shows ${ff}, not ${expected}, ${GRACE_DAYS}+ days after the release.`);

// Chrome: the item's status through the API (published revision, and any submission in review or refused)
const { CWS_SERVICE_ACCOUNT, CWS_PUBLISHER_ID: publisher, CWS_EXTENSION_ID: item } = process.env;
if (CWS_SERVICE_ACCOUNT && publisher && item) {
  const key = JSON.parse(CWS_SERVICE_ACCOUNT), now = Math.floor(Date.now() / 1000);
  const b64 = (d) => Buffer.from(d).toString('base64url');
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/chromewebstore', aud: key.token_uri ?? 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = createSign('RSA-SHA256').update(`${head}.${claims}`).sign(key.private_key, 'base64url');
  const tok = await fetch(key.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claims}.${sig}` }),
  }).then((r) => r.json());
  const st = await fetch(`https://chromewebstore.googleapis.com/v2/publishers/${publisher}/items/${item}:fetchStatus`, { headers: { Authorization: `Bearer ${tok.access_token}` } }).then((r) => r.json());
  console.log('Chrome Web Store status:', JSON.stringify(st));
  const pub = st?.publishedItemRevisionStatus?.distributionChannels?.[0]?.crxVersion ?? null;
  const sub = st?.submittedItemRevisionStatus ?? null;
  console.log(`Chrome Web Store: published ${pub ?? 'unknown'}, in review ${sub?.distributionChannels?.[0]?.crxVersion ?? 'none'} (${sub?.state ?? '-'})`);
  if (sub && /REJECT|FAIL|CANCEL/i.test(String(sub.state))) problems.push(`Chrome refused the submission (${sub.state}): open the Developer Dashboard.`);
  if (pub !== expected && late && !(sub && sub.distributionChannels?.[0]?.crxVersion === expected)) problems.push(`Chrome gives people ${pub}, not ${expected}, and ${expected} isn't in review.`);
} else console.log('Chrome Web Store: not checked (no CWS_* secrets here).');

if (problems.length) {
  console.error('\n' + problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log('\n✓ Both stores are where they should be.');
