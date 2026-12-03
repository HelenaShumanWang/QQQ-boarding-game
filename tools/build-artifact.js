#!/usr/bin/env node
/**
 * Build the page that gets published privately on claude.ai.
 *
 * That page is the same game: the same engine, the same table, the same art.
 * It differs in three ways, all forced by where it runs.
 *
 *   There is no server, so there are no online rooms. A room needs a machine
 *   in the middle holding the one true game and keeping four hands apart.
 *   What is left is pass and play, and playing against three bots.
 *
 *   The published page has no head of its own: claude.ai wraps it. So the
 *   stylesheet is written into the page instead of linked, and the title and
 *   the styles come first inside the body.
 *
 *   Files sit beside the page rather than at the root, so an import map
 *   redirects the engine's absolute imports and a base global moves the art
 *   and the data files. Both of those are no ops when the server serves it.
 *
 *   node tools/build-artifact.js
 *
 * writes artifact/index.html, which is committed so that the published page
 * can always be traced back to something readable.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/** Everything between <body> and </body> in the app's own page. */
function bodyOf(html) {
  const open = html.indexOf('<body>');
  const close = html.lastIndexOf('</body>');
  if (open < 0 || close < 0) throw new Error('client/index.html has no body');
  return html.slice(open + '<body>'.length, close);
}

/** Drop the parts that only make sense when a server is serving the page. */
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

const EXTRA_CSS = `
/* Only the published copy needs these: the deck backs, which the stylesheet
   normally reaches at the root, and the panel that tells a playtester who
   has just opened a link what the team would like to know. */
.deck-class { background-image: url("art/back-class.webp"); }
.deck-research { background-image: url("art/back-research.webp"); }
.deck-social { background-image: url("art/back-social.webp"); }

/* claude.ai wraps the page, so the height has to be handed down the whole
   chain or the board grows past the window and loses its top row. The app
   uses 100% rather than 100svh so it sits inside the safe area padding the
   wrapper puts on :root. */
html, body, #app { height: 100%; }
.screen { min-height: 100%; }
.table { height: 100%; }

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

const head = `<title>3Q</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${read('client/style.css')}
${EXTRA_CSS}</style>

<script type="importmap">
{ "imports": { "/shared/engine/": "./shared/engine/" } }
</script>
<script>
  // The art and the data files sit beside this page, not at the root.
  window.__3Q_BASE = './';
</script>
`;

const page = `${head}
${strip(bodyOf(read('client/index.html')))}

<script type="module" src="app.js"></script>
`;

writeFileSync(join(ROOT, 'artifact', 'index.html'), page);
console.log(`artifact/index.html  ${Math.round(page.length / 1024)} KB`);

/** The files that go up beside the page, as published path to source path. */
export const FILES = {
  'app.js': 'artifact/app.js',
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
  'art/manifest.json': 'client/art/manifest.json',
  'art/board.webp': 'client/art/board.webp',
  'art/star.webp': 'client/art/star.webp',
  'art/back-class.webp': 'client/art/back-class.webp',
  'art/back-project.webp': 'client/art/back-project.webp',
  'art/back-research.webp': 'client/art/back-research.webp',
  'art/back-social.webp': 'client/art/back-social.webp',
  'art/frame-class.webp': 'client/art/frame-class.webp',
  'art/frame-project.webp': 'client/art/frame-project.webp',
  'art/frame-research.webp': 'client/art/frame-research.webp',
  'art/frame-social.webp': 'client/art/frame-social.webp',
  'art/frame-world.webp': 'client/art/frame-world.webp',
};

if (process.argv.includes('--files')) console.log(JSON.stringify(FILES, null, 2));
