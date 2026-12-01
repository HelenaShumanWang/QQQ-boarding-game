#!/usr/bin/env node
/**
 * Build a plain, self contained website.
 *
 * The three things somebody can do on their own, which is the whole demo,
 * run entirely in the browser: the walk through, a game against three bots,
 * and four people passing one device. None of them talks to a server. So the
 * demo does not need one, and this writes it out as an ordinary folder of
 * files that any static host will serve, with no account tied to it and no
 * platform deciding who is allowed in.
 *
 *   node tools/build-site.js
 *
 * writes site/, which you upload. Online rooms are NOT in here, because a
 * room does need a server in the middle: for those, run the full app with
 * node server/index.js.
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'site');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/** Everything between <body> and </body> in the app's own page. */
function bodyOf(html) {
  const open = html.indexOf('<body>');
  const close = html.lastIndexOf('</body>');
  if (open < 0 || close < 0) throw new Error('client/index.html has no body');
  return html.slice(open + '<body>'.length, close);
}

/** Drop the parts that only make sense when the app's own server serves it. */
function strip(body) {
  const gone = [
    /\n\s*<script type="module" src="\/app\.js"><\/script>/,
    /\n\s*<noscript>[\s\S]*?<\/noscript>/,
  ];
  let out = body;
  for (const pattern of gone) {
    if (!pattern.test(out)) throw new Error(`client/index.html no longer contains ${pattern}`);
    out = out.replace(pattern, '');
  }
  return out.trim();
}

/** The files that sit beside the page, as published path to source path. */
const FILES = {
  'app.js': 'artifact/app.js',
  // Same layout as the published page, so one app.js serves both targets.
  'client/ui/cards.js': 'client/ui/cards.js',
  'client/ui/local.js': 'client/ui/local.js',
  'client/ui/net.js': 'client/ui/net.js',
  'client/ui/paths.js': 'client/ui/paths.js',
  'client/ui/screens.js': 'client/ui/screens.js',
  'client/ui/table.js': 'client/ui/table.js',
  'client/ui/tutorial.js': 'client/ui/tutorial.js',
  'shared/engine/bot.js': 'shared/engine/bot.js',
  'shared/engine/data.js': 'shared/engine/data.js',
  'shared/engine/game.js': 'shared/engine/game.js',
  'shared/engine/rng.js': 'shared/engine/rng.js',
  'data/changing-world-cards.json': 'data/changing-world-cards.json',
  'data/experience-cards.json': 'data/experience-cards.json',
  'data/project-cards.json': 'data/project-cards.json',
  'data/settings.json': 'data/settings.json',
};

const ART = [
  'manifest.json', 'board.webp', 'star.webp',
  'back-class.webp', 'back-project.webp', 'back-research.webp', 'back-social.webp',
  'frame-class.webp', 'frame-project.webp', 'frame-research.webp', 'frame-social.webp',
  'frame-world.webp',
];

const EXTRA_CSS = `
/* The deck backs, which the stylesheet normally reaches at the root. */
.deck-class { background-image: url("art/back-class.webp"); }
.deck-research { background-image: url("art/back-research.webp"); }
.deck-social { background-image: url("art/back-social.webp"); }

.menu, .sheet-screen {
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
}

.playtest-note {
  width: min(100%, 34rem);
  display: grid;
  gap: 0.6rem;
  text-align: left;
  padding: 1.2rem 1.4rem;
  border-radius: 18px;
  border: 1px solid var(--gold-soft);
  background: rgba(255, 253, 248, 0.7);
}
.playtest-note h2 { font-size: 1.05rem; }
.playtest-note p { color: var(--ink-soft); font-size: 0.92rem; }
.playtest-note ul { margin: 0; padding-left: 1.1rem; color: var(--ink-soft); font-size: 0.92rem; display: grid; gap: 0.3rem; }
.playtest-note li { padding-left: 0.2rem; }
.playtest-note .small { font-size: 0.85rem; }

.link-button {
  border: 0;
  background: none;
  padding: 0;
  color: var(--gold);
  text-decoration: underline;
  font-size: inherit;
}
.spill {
  width: 100%;
  min-height: 7rem;
  margin-top: 0.6rem;
  font-size: 0.72rem;
  border-radius: 10px;
  border: 1px solid var(--gold-soft);
  background: var(--paper);
  color: var(--ink);
}
`;

function page() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f7d6c1">
<meta name="color-scheme" content="light">
<!-- The artwork is the team's own and is not meant to be found by strangers.
     This asks search engines to leave the page out of their indexes. It is a
     request they honour, not a lock: anybody with the address can still open
     the page. -->
<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">
<title>3Q</title>
<link rel="icon" href="art/star.webp">
<style>
/* min-height, not height. Pinned to exactly the window, the menu could not
   scroll on a phone and the button at the bottom of it was simply cut off.
   The table sets its own height, so it is unaffected. */
html, body { min-height: 100%; margin: 0; }
img { max-width: 100%; }
[hidden] { display: none !important; }
#app { min-height: 100svh; }
.screen { min-height: 100svh; }
.table { height: 100svh; }
${read('client/style.css')}
${EXTRA_CSS}</style>
<script type="importmap">
{ "imports": { "/shared/engine/": "./shared/engine/" } }
</script>
<script>
  // Everything sits beside this page rather than at the root, so the site
  // works whether it is served from a domain root or from a subfolder.
  window.__3Q_BASE = './';
</script>
</head>
<body>
${strip(bodyOf(read('client/index.html')))}

<noscript><p style="padding:2rem;font:1rem/1.6 Georgia,serif">3Q needs JavaScript switched on.</p></noscript>
<script type="module" src="app.js"></script>
</body>
</html>
`;
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), page());

let bytes = Buffer.byteLength(page());
for (const [to, from] of Object.entries(FILES)) {
  const dest = join(OUT, to);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(ROOT, from), dest);
  bytes += readFileSync(dest).length;
}
mkdirSync(join(OUT, 'art'), { recursive: true });
for (const name of ART) {
  cpSync(join(ROOT, 'client', 'art', name), join(OUT, 'art', name));
  bytes += readFileSync(join(OUT, 'art', name)).length;
}

// The card drawings, which are generated by tools/make-card-art.js and are
// one small file each rather than one sheet, so a card asks for its own.
const CARD_ART = join(ROOT, 'client', 'art', 'cards');
if (existsSync(CARD_ART)) {
  mkdirSync(join(OUT, 'art', 'cards'), { recursive: true });
  for (const name of readdirSync(CARD_ART)) {
    if (!name.endsWith('.svg')) continue;
    cpSync(join(CARD_ART, name), join(OUT, 'art', 'cards', name));
    bytes += readFileSync(join(OUT, 'art', 'cards', name)).length;
  }
}

// A plain text note for whoever ends up holding the folder.
writeFileSync(join(OUT, 'README.txt'), `3Q, a board game about college life.

This folder is a complete website. Upload the whole folder to any static web
host and open index.html. Nothing here needs a server, a database or an
account: the game runs entirely in the browser.

What is in it:
  the walk through, a game against three bots, and four people passing one
  device around.

What is not:
  online rooms, where four people play from four devices. Those need a
  server in the middle to keep the four hands apart, so they live in the
  full app instead.

The artwork belongs to the team that made the game. The page asks search
engines not to index it, but anybody who has the address can open it, so
please pass the address on carefully.
`);

const count = Object.keys(FILES).length + ART.length + 2;
console.log(`site/  ${count} files, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
console.log('Upload the whole site folder to any static host.');
