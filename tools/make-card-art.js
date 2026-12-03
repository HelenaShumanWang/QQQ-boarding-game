/**
 * Draw the card illustrations.
 *
 * Emma's playtest note asked for "pictures on the cards that illustrate what
 * the card is representative of". Kate painted the board and the frames in
 * watercolour, so these are watercolour too: see tools/art/watercolour.js for
 * the technique and tools/art/scenes-reference.js for the three drawings the
 * style was settled on. An earlier attempt in flat vector icons with black
 * outlines was thrown out for looking like clip art glued onto a painting.
 *
 * The scenes live in tools/art/scenes-*.js, one file per batch. This file
 * only decides which card gets which drawing and writes the files out.
 *
 *   node tools/make-card-art.js          writes client/art/cards/*.svg
 *   node tools/make-card-art.js --list   says what it would write
 */

import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paint } from './art/watercolour.js';
import { REFERENCE } from './art/scenes-reference.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'client', 'art', 'cards');

/* The scenes the reference file already holds, under the names the cards use. */
const FROM_REFERENCE = {
  'senior-thesis': REFERENCE.thesis,
  'write-a-musical': REFERENCE.masks,
  'campus-festival': REFERENCE.festival,
};

/* Every other batch, loaded if it has been written yet. */
const BATCHES = [
  'scenes-projects-a.js', 'scenes-projects-b.js', 'scenes-world.js',
  'scenes-class.js', 'scenes-research-a.js', 'scenes-research-b.js',
  'scenes-social-a.js', 'scenes-social-b.js',
  // the two Changing World cards the app does not run yet, drawn so the
  // printed set can carry all nine
  'scenes-world-extra.js',
  // Winner's Dilemma and the nine experience cards written after Kate's
  // printed sheet
  'scenes-new-cards.js',
];

/**
 * Which drawing an experience card gets, by the words printed on it. Five
 * different Class cards say Social Sciences and they all want the same
 * picture, so this maps the title rather than the card id.
 */
const BY_TITLE = {
  'Social Sciences': 'social-sciences',
  Arts: 'arts',
  Engineering: 'engineering',
  Humanities: 'humanities',

  'Breakthrough!': 'breakthrough',
  'Solve a problem': 'solve-a-problem',
  'Go to a conference': 'go-to-a-conference',
  'Study study study': 'study-study-study',
  'Spend 5 hours in the library': 'spend-5-hours-in-the-library',
  Hackathon: 'hackathon',
  'Read a book on your topic of study': 'read-a-book-on-your-topic',
  'Read a book for fun': 'read-a-book-for-fun',
  'Get distracted': 'get-distracted',
  'Sit at your computer but get distracted': 'sit-and-get-distracted',
  "Someone in the library isn't using headphones & you can't focus": 'no-headphones',
  "Writer's block": 'writers-block',
  'Bail on a hangout to do work': 'bail-on-a-hangout',

  "Go to your friend's performance": 'friends-performance',
  'Go to a workshop your friend is hosting': 'friends-workshop',
  'Have dinner on the row': 'dinner-on-the-row',
  'Make a new friend': 'make-a-new-friend',
  'Meet your marriage pact': 'marriage-pact',
  'Board game night': 'board-game-night',
  'Late night dorm convo': 'late-night-dorm-convo',
  'Late night chat @ On Call where your friend explains their project': 'late-night-chat',
  'Your friend gets super excited and infodumps': 'infodump',
  'Stay up too late and sleep through class': 'slept-through-class',
  'Work through roommate conflict': 'roommate-conflict',
  'Go through a breakup': 'go-through-a-breakup',

  // written after Kate's printed sheet, to even the three decks at eighteen
  'Go to office hours': 'go-to-office-hours',
  'Your paper comes back covered in notes': 'paper-covered-in-notes',
  'Explain your research to your family': 'explain-to-your-family',
  'Call home': 'call-home',
  'Sit with a friend who is having a hard week': 'sit-with-a-friend',
  'Say yes to something that scares you': 'say-yes',
  'Cook a big meal for your whole floor': 'cook-for-the-floor',
  'Homesick on a Sunday': 'homesick-on-a-sunday',
  'Watch the sunrise with your friends': 'watch-the-sunrise',
};

const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

async function collectScenes() {
  const scenes = { ...FROM_REFERENCE };
  const missing = [];
  for (const file of BATCHES) {
    const path = join(ROOT, 'tools', 'art', file);
    if (!existsSync(path)) { missing.push(file); continue; }
    const mod = await import(`./art/${file}`);
    Object.assign(scenes, mod.SCENES ?? {});
  }
  return { scenes, missing };
}

/** Which card, project or Changing World card points at which drawing. */
function wiring() {
  const map = {};
  for (const project of read('data/project-cards.json').cards) map[project.id] = project.id;
  for (const card of read('data/changing-world-cards.json').cards) map[card.id] = card.id;
  const decks = read('data/experience-cards.json').decks;
  for (const deck of Object.keys(decks)) {
    for (const card of decks[deck].cards) {
      const name = BY_TITLE[card.title];
      if (name) map[card.id] = name;
    }
  }
  return map;
}

/**
 * Painted, but not on any card the app deals. Specialization and PhD
 * Defense are in Kate's doc and on the printed sheet, and the app does not
 * run them yet, so they get a drawing and no entry in the card map.
 */
const PRINT_ONLY = ['specialization', 'phd-defense'];

const { scenes, missing } = await collectScenes();
const map = wiring();
const wanted = [...new Set([...Object.values(map), ...PRINT_ONLY])].sort();
const have = wanted.filter((name) => scenes[name]);
const absent = wanted.filter((name) => !scenes[name]);

if (process.argv.includes('--list')) {
  console.log(`${wanted.length} drawings wanted, ${have.length} painted, ${absent.length} still to paint`);
  if (missing.length) console.log(`batch files not written yet: ${missing.join(', ')}`);
  if (absent.length) console.log(`no scene for: ${absent.join(', ')}`);
} else {
  mkdirSync(OUT, { recursive: true });
  for (const name of readdirSync(OUT)) if (name.endsWith('.svg')) rmSync(join(OUT, name));
  for (const name of have) {
    writeFileSync(join(OUT, `${name}.svg`), paint(scenes[name], name.replace(/-/g, ' ')));
  }
  // The app already fetches the manifest for the frame geometry, so the map
  // from card to drawing rides along in it rather than costing a second
  // request or a guess that ends in a 404 per card.
  const manifestPath = join(ROOT, 'client', 'art', 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.drawings = Object.fromEntries(
    Object.entries(map).filter(([, name]) => scenes[name]).sort(([a], [b]) => a.localeCompare(b)),
  );
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`painted ${have.length} of ${wanted.length} drawings`
    + ` for ${Object.keys(manifest.drawings).length} cards`
    + `, plus ${PRINT_ONLY.length} for the printed sheet only`);
  if (absent.length) console.log(`still to paint: ${absent.join(', ')}`);
}
