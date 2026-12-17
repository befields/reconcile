#!/usr/bin/env node
// Build both editions: bundle src/main.js (with three.js) into one inline script inside src/index.html.
//   reconcile.html       Red Hat edition: the official Red Hat logo, unaltered, embedded as data URIs
//   reconcile-open.html  open edition: no Red Hat logo or Red Hat branding (facts that name products stay)
//   node tools/build.cjs          write both
//   node tools/build.cjs --check  fail if either file is out of date
'use strict';
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild');
const ROOT = path.resolve(__dirname, '..');
const js = esbuild.buildSync({
  entryPoints: [path.join(ROOT, 'src', 'main.js')], bundle: true, format: 'iife', minify: true, write: false,
  target: 'es2020', legalComments: 'inline', logLevel: 'error',
}).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const src = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8').replace('/*%%GAME_JS%%*/', () => js);
const logo = (f) => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'brand', f)).toString('base64');
const rh = src.replace(/<!--RH-->|<!--\/RH-->/g, '')
  .replaceAll('%%EDITION%%', 'A Red Hat arcade game')
  .replaceAll('%%LOGO_REVERSE%%', logo('logo-redhat-reverse.svg'))
  .replaceAll('%%LOGO_STANDARD%%', logo('logo-redhat-standard.svg'));
const open = src.replace(/<!--RH-->[\s\S]*?<!--\/RH-->/g, '').replaceAll('%%EDITION%%', 'An open source arcade game');
for (const [name, s] of [['reconcile.html', rh], ['reconcile-open.html', open]]) {
  if (/%%[A-Z_]+%%/.test(s)) { console.error(`${name}: an unreplaced %%placeholder%% is left`); process.exit(1); }
  if (/<script[^>]+src=|<link[^>]+href=["']https?:|\bfetch\(|XMLHttpRequest|WebSocket\(|sendBeacon/.test(s)) { console.error(`${name}: looks like it loads something from the network`); process.exit(1); }
}
if (/svg\+xml|alt="Red Hat"|Red Hat arcade/.test(open)) { console.error('reconcile-open.html still contains a Red Hat logo or Red Hat branding'); process.exit(1); }
const check = process.argv.includes('--check');
let stale = false;
for (const [name, s] of [['reconcile.html', rh], ['reconcile-open.html', open]]) {
  const f = path.join(ROOT, name);
  if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s) { console.error(`${name} is out of date: run node tools/build.cjs`); stale = true; } }
  else { fs.writeFileSync(f, s); console.log(`wrote ${name} (${Math.round(s.length / 1024)} KB)`); }
}
process.exit(stale ? 1 : 0);
