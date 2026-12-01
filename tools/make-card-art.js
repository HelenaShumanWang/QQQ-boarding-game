/**
 * Draw the card illustrations.
 *
 * Emma's playtest note asked for "pictures on the cards that illustrate what
 * the card is representative of", and the same drawings have to work twice
 * over: at about 40px on a phone, and at the size of a real card once the
 * team prints them. So every one of them is a handful of flat shapes with a
 * heavy outline, in the colours already on Kate's board, and nothing that
 * depends on fine detail surviving.
 *
 * They are written here rather than drawn by hand so that forty five of them
 * stay in one style, and so changing the line weight or the palette is one
 * edit rather than forty five.
 *
 *   node tools/make-card-art.js          writes client/art/cards/*.svg
 *   node tools/make-card-art.js --list   names them without writing anything
 */

import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'client', 'art', 'cards');

/* The board's own colours, so a drawing never arrives as a stranger. */
const INK = '#3b2f2a';
const GOLD = '#c89b54';
const CREAM = '#f9f0d4';
const PAPER = '#fdf6ec';
const CLASS = '#6fae6a';
const RESEARCH = '#3f9cbb';
const SOCIAL = '#8268b8';
const PROJECT = '#e4727c';
const SKY = '#c8edf9';
const LEAF = '#dff0c8';
const PLUM = '#e4cdf4';
const BLUSH = '#fee8e5';

const W = 100;            // the drawing is 100 by 100 and scales to anything
const STROKE = 4.2;       // heavy enough to survive being shrunk to a thumbnail

/* ------------------------------------------------------------- primitives */

const attrs = (o) => Object.entries(o)
  .filter(([, v]) => v !== undefined && v !== null)
  .map(([k, v]) => `${k}="${v}"`).join(' ');

const shape = (name, o) => `<${name} ${attrs(o)}/>`;

const box = (x, y, w, h, fill, extra = {}) =>
  shape('rect', { x, y, width: w, height: h, rx: extra.rx ?? 3, fill, ...line(extra) });
const disc = (cx, cy, r, fill, extra = {}) =>
  shape('circle', { cx, cy, r, fill, ...line(extra) });
const draw = (d, fill, extra = {}) => shape('path', { d, fill: fill ?? 'none', ...line(extra) });
const stroke = (d, extra = {}) => shape('path', { d, fill: 'none', ...line({ w: STROKE, ...extra }) });
const poly = (points, fill, extra = {}) => shape('polygon', { points, fill, ...line(extra) });

function line({ w = STROKE, c = INK, cap = 'round', join = 'round', dash } = {}) {
  if (w === 0) return { stroke: 'none' };
  return {
    stroke: c, 'stroke-width': w, 'stroke-linecap': cap, 'stroke-linejoin': join,
    'stroke-dasharray': dash,
  };
}

/** A face, three strokes, used wherever the card is about people. */
const head = (cx, cy, r, fill) => [
  disc(cx, cy, r, fill),
  draw(`M ${cx - r * 1.5} ${cy + r * 2.6} a ${r * 1.5} ${r * 1.7} 0 0 1 ${r * 3} 0 z`, fill),
].join('');

const star = (cx, cy, r, fill = GOLD) => {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 ? r * 0.44 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`);
  }
  return poly(pts.join(' '), fill);
};

const note = (cx, cy, s = 1, fill = INK) => [
  disc(cx, cy, 5 * s, fill, { w: 0 }),
  shape('rect', { x: cx + 3.4 * s, y: cy - 20 * s, width: 2.6 * s, height: 20 * s, fill, stroke: 'none' }),
  draw(`M ${cx + 6 * s} ${cy - 20 * s} q ${7 * s} ${2 * s} ${7 * s} ${7 * s} q ${-2 * s} ${-3 * s} ${-7 * s} ${-2.5 * s} z`, fill, { w: 0 }),
].join('');

/* ------------------------------------------------------------ the projects */

/** @type {Record<string, () => string>} */
const PROJECTS = {
  'group-lab-report': () => [
    box(26, 22, 48, 60, PAPER),
    stroke('M 36 38 H 64 M 36 50 H 64 M 36 62 H 56'),
    head(22, 20, 7, CLASS), head(78, 20, 7, RESEARCH),
    head(22, 84, 7, SOCIAL), head(78, 84, 7, PROJECT),
  ].join(''),

  // A notice on a board and the people it pulled in. A poster on its own was
  // any sheet of paper at all.
  'start-a-club': () => [
    box(24, 10, 52, 42, CREAM),
    disc(50, 8, 4.5, PROJECT),
    stroke('M 34 24 H 66 M 34 34 H 58'),
    head(30, 66, 8, CLASS), head(50, 62, 9, SOCIAL), head(70, 66, 8, RESEARCH),
  ].join(''),

  'hackathon-app': () => [
    box(32, 12, 36, 70, PAPER, { rx: 7 }),
    box(38, 22, 24, 44, SKY, { rx: 2, w: 0 }),
    draw('M 53 26 L 42 46 H 50 L 47 62 L 60 42 H 51 Z', GOLD),
    disc(50, 74, 3.4, INK, { w: 0 }),
  ].join(''),

  // Confetti over a cup. The string of bunting that used to be up there read
  // as a moustache at any size worth printing.
  'throw-a-dorm-party': () => [
    draw('M 32 42 H 68 L 62 84 H 38 Z', BLUSH),
    stroke('M 32 42 H 68'),
    poly('18,14 26,18 20,26', SOCIAL, { w: 3 }),
    poly('48,8 56,12 50,20', PROJECT, { w: 3 }),
    poly('76,16 84,20 78,28', CLASS, { w: 3 }),
    poly('14,36 21,40 15,47', GOLD, { w: 3 }),
    poly('80,40 87,44 81,51', RESEARCH, { w: 3 }),
  ].join(''),

  'research-poster': () => [
    box(16, 18, 68, 52, PAPER),
    box(26, 44, 10, 18, RESEARCH, { rx: 1 }),
    box(42, 34, 10, 28, CLASS, { rx: 1 }),
    box(58, 26, 10, 36, SOCIAL, { rx: 1 }),
    stroke('M 50 70 V 86 M 34 86 H 66'),
  ].join(''),

  'startup-pitch': () => [
    box(14, 18, 72, 48, PAPER),
    stroke('M 24 56 L 40 40 L 52 50 L 74 28'),
    draw('M 62 28 H 76 V 42 Z', GOLD),
    stroke('M 50 66 V 82 M 34 82 H 66'),
  ].join(''),

  'senior-thesis': () => [
    box(20, 58, 60, 10, CREAM, { rx: 2 }),
    box(22, 44, 56, 10, PAPER, { rx: 2 }),
    box(24, 30, 52, 10, CREAM, { rx: 2 }),
    box(26, 14, 48, 12, RESEARCH, { rx: 2 }),
    stroke('M 20 78 H 80'),
  ].join(''),

  'student-film': () => [
    box(18, 36, 64, 44, PAPER),
    draw('M 18 22 L 78 12 L 82 26 L 22 36 Z', INK, { w: 0 }),
    stroke('M 34 19 L 30 33 M 50 16 L 46 30 M 66 13 L 62 27', { c: PAPER, w: 3.4 }),
    draw('M 42 48 L 64 58 L 42 68 Z', PROJECT),
  ].join(''),

  'teach-a-workshop': () => [
    box(16, 14, 68, 48, CREAM),
    stroke('M 28 30 H 60 M 28 42 H 50'),
    stroke('M 32 62 L 26 86 M 68 62 L 74 86 M 50 62 V 72'),
    head(50, 76, 6, CLASS),
  ].join(''),

  'run-for-student-government': () => [
    box(20, 40, 60, 42, CREAM),
    draw('M 36 40 L 42 14 H 70 L 64 40 Z', PAPER),
    stroke('M 50 50 V 58'),
    poly('50,22 53,29 60,29 54,34 57,41 50,36 43,41 46,34 40,29 47,29', PROJECT, { w: 0 }),
  ].join(''),

  'robot-competition': () => [
    stroke('M 50 12 V 22'), disc(50, 10, 4, GOLD),
    box(28, 22, 44, 36, PAPER, { rx: 6 }),
    disc(40, 38, 5.5, RESEARCH), disc(60, 38, 5.5, RESEARCH),
    box(36, 62, 28, 22, CREAM, { rx: 4 }),
    stroke('M 28 68 H 18 M 72 68 H 82'),
  ].join(''),

  // The two masks, which is the one drawing everybody reads as theatre.
  'write-a-musical': () => [
    draw('M 10 28 q 18 -12 34 0 q -4 44 -17 44 q -13 0 -17 -44 z', PLUM),
    disc(21, 38, 3, INK, { w: 0 }), disc(33, 38, 3, INK, { w: 0 }),
    stroke('M 20 54 q 7 8 14 0', { w: 3.2 }),
    draw('M 56 36 q 18 -12 34 0 q -4 44 -17 44 q -13 0 -17 -44 z', CREAM),
    disc(67, 46, 3, INK, { w: 0 }), disc(79, 46, 3, INK, { w: 0 }),
    stroke('M 66 66 q 7 -8 14 0', { w: 3.2 }),
  ].join(''),
};

/* -------------------------------------------------- the Changing World set */

/** @type {Record<string, () => string>} */
const WORLD = {
  'trade-day': () => [            // Career Fair
    // Two hands holding a card each, and the cards changing places. Two bare
    // rectangles with arrows said nothing at all.
    // Two cards and two arcs crossing between them. One arc underneath read
    // as a smile, which turned the pair of cards into a pair of eyes.
    box(8, 30, 30, 40, CREAM), box(62, 30, 30, 40, PAPER),
    stroke('M 20 50 H 28 M 72 50 H 80', { w: 3.2 }),
    stroke('M 40 24 q 10 -10 20 0', { c: PROJECT, w: 4.2 }),
    draw('M 62 20 L 58 30 L 68 29 Z', PROJECT, { w: 0 }),
    stroke('M 60 80 q -10 10 -20 0', { c: RESEARCH, w: 4.2 }),
    draw('M 38 84 L 42 74 L 32 75 Z', RESEARCH, { w: 0 }),
  ].join(''),

  'ai-boom': () => [              // AI Homework
    // An assignment with a machine's head on it. A round green face read as
    // a smiley sticker rather than as anything to do with a computer.
    box(18, 10, 52, 66, PAPER),
    stroke('M 28 28 H 60 M 28 40 H 60 M 28 52 H 48'),
    stroke('M 70 56 V 64'), disc(70, 54, 3.4, GOLD),
    box(54, 64, 32, 24, CLASS, { rx: 5 }),
    disc(63, 75, 3.4, INK, { w: 0 }), disc(77, 75, 3.4, INK, { w: 0 }),
  ].join(''),

  // A marquee with bunting along the front. A sun over a swag of flags read
  // as a face with teeth once it was small.
  'campus-festival': () => [
    disc(20, 18, 10, GOLD),
    stroke('M 20 2 V 7 M 4 18 H 9 M 9 7 L 12 10 M 31 7 L 28 10', { w: 3.4 }),
    draw('M 14 50 L 50 26 L 86 50 Z', BLUSH),
    box(22, 50, 56, 34, CREAM),
    stroke('M 14 58 H 86'),
    draw('M 24 58 L 32 58 L 28 68 Z', SOCIAL, { w: 2.6 }),
    draw('M 40 58 L 48 58 L 44 68 Z', PROJECT, { w: 2.6 }),
    draw('M 56 58 L 64 58 L 60 68 Z', CLASS, { w: 2.6 }),
    draw('M 72 58 L 80 58 L 76 68 Z', RESEARCH, { w: 2.6 }),
  ].join(''),

  'ai-advances': () => [
    box(28, 30, 44, 44, PAPER, { rx: 5 }),
    box(40, 42, 20, 20, RESEARCH, { rx: 2 }),
    stroke('M 38 30 V 20 M 50 30 V 18 M 62 30 V 20 M 38 74 V 84 M 50 74 V 86 M 62 74 V 84'),
    stroke('M 28 44 H 18 M 28 60 H 18 M 72 44 H 82 M 72 60 H 82'),
    stroke('M 78 26 L 88 16 M 82 16 H 88 V 22', { c: PROJECT, w: 4.6 }),
  ].join(''),

  // A virus, and nothing that could be read as a face. The first attempt had
  // eyes and a smile on it, which made the pandemic card look pleased.
  covid: () => [
    stroke('M 50 12 V 24 M 50 76 V 88 M 12 50 H 24 M 76 50 H 88'
      + ' M 23 23 L 32 32 M 77 23 L 68 32 M 23 77 L 32 68 M 77 77 L 68 68'),
    disc(50, 10, 4, PROJECT, { w: 0 }), disc(50, 90, 4, PROJECT, { w: 0 }),
    disc(10, 50, 4, PROJECT, { w: 0 }), disc(90, 50, 4, PROJECT, { w: 0 }),
    disc(21, 21, 4, PROJECT, { w: 0 }), disc(79, 21, 4, PROJECT, { w: 0 }),
    disc(21, 79, 4, PROJECT, { w: 0 }), disc(79, 79, 4, PROJECT, { w: 0 }),
    disc(50, 50, 24, BLUSH),
    disc(42, 44, 5, PROJECT, { w: 0 }), disc(59, 52, 6, PROJECT, { w: 0 }),
    disc(45, 60, 4, PROJECT, { w: 0 }),
  ].join(''),

  'greek-life': () => [
    box(30, 40, 40, 36, CREAM, { rx: 3 }),
    stroke('M 30 52 H 70 M 50 40 V 76'),
    draw('M 50 40 q -16 -4 -14 -14 q 2 -8 14 6 q 12 -14 14 -6 q 2 10 -14 14 z', SOCIAL),
    stroke('M 20 70 L 12 78 M 80 70 L 88 78', { c: GOLD }),
  ].join(''),

  'patent-acquired': () => [
    box(20, 12, 60, 54, PAPER),
    stroke('M 30 28 H 70 M 30 40 H 70 M 30 52 H 56'),
    disc(66, 68, 14, GOLD),
    stroke('M 60 80 L 56 94 L 66 88 L 76 94 L 72 80', { w: 3.6 }),
  ].join(''),
};

/* ------------------------------------------------------------------ write */

function svg(body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" role="img" aria-label="${title}">
  <title>${title}</title>
  ${body}
</svg>
`;
}

const ALL = { ...PROJECTS, ...WORLD };

if (process.argv.includes('--list')) {
  for (const id of Object.keys(ALL)) console.log(id);
} else {
  mkdirSync(OUT, { recursive: true });
  for (const name of readdirSync(OUT)) {
    if (name.endsWith('.svg')) rmSync(join(OUT, name));
  }
  for (const [id, scene] of Object.entries(ALL)) {
    writeFileSync(join(OUT, `${id}.svg`), svg(scene(), id.replace(/-/g, ' ')));
  }
  // The app already fetches this file for the frame geometry, so the list of
  // which cards have a drawing rides along in it rather than costing a
  // second request or a guess that ends in a 404 per card.
  const manifestPath = join(ROOT, 'client', 'art', 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.drawings = Object.keys(ALL).sort();
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`wrote ${Object.keys(ALL).length} drawings to client/art/cards`
    + ` and listed them in client/art/manifest.json`);
}
