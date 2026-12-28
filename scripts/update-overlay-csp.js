#!/usr/bin/env node
// The CSP of each local HTML window allows only its own inline script, by hash.
// Run after editing one of those scripts:  npm run csp:update
// Check only (exit 1 when a hash is stale): npm run csp:check
const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');

const PAGES = [
  'src/area-selector/area-selector.html',
  'src/overlay/recording-area-overlay.html',
  'src/overlay/recording-overlay.html',
  'src/overlay/speaker-notes.html',
  'src/overlay/webcam-preview.html',
];

const check = process.argv.includes('--check');
let stale = false;

for (const page of PAGES) {
  const file = path.join(__dirname, '..', page);
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) throw new Error(`${page}: expected one inline script, found ${scripts.length}`);

  // Browsers hash the script after turning CRLF into LF
  const hash = createHash('sha256').update(scripts[0][1].replace(/\r\n?/g, '\n')).digest('base64');
  const updated = html.replace(/script-src '[^']*'/, () => `script-src 'sha256-${hash}'`);
  if (!updated.includes(`script-src 'sha256-${hash}'`)) throw new Error(`${page}: no script-src in its CSP`);
  if (updated === html) continue;

  stale = true;
  console.log(`${page}: ${check ? 'stale script hash, run "npm run csp:update"' : 'updated'}`);
  if (!check) fs.writeFileSync(file, updated);
}

if (check && stale) process.exit(1);
if (!stale) console.log('CSP script hashes are up to date');
