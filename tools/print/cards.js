/**
 * Everything that is missing from Kate's printed sheet, ready to print,
 * cut and play with.
 *
 * Her sheet (art-source/3Q_all_cards.pdf) has the board, the backs, the
 * projects and the sixty two experience cards she drew. It does not have the
 * Changing World cards, and it does not have the nine experience cards the
 * team added afterwards to even the three decks at eighteen each. Those
 * nineteen cards are what this writes.
 *
 * Four things this has to get right that the app does not care about.
 *
 * The size. Her cards measure 63.5 by 75.5mm on the page, three across and
 * three down on A4. A card that is going to be shuffled in with hers has to
 * be the same size or it shows through the back of the deck, so the grid
 * here is hers, measured off page 4 of her file rather than guessed.
 *
 * A back. A Changing World card is shuffled into one of the three experience
 * decks, so from behind it has to be that deck's back or everyone sees it
 * coming. There is no Changing World back and there should not be one. The
 * app uses the project back for them, which is arbitrary and harmless there
 * because a Changing World card is never face down on screen.
 *
 * Two sides, not two halves. Each sheet of faces is followed by its sheet of
 * backs, with the columns mirrored, so the pair goes through a printer in
 * duplex and every back lands behind its own face. Cut once, through both
 * sides at the same time.
 *
 * A shape. The gold Changing World frame is 0.67 wide to tall, the same shape
 * as a project card. The experience cards are 0.84. A 0.67 card in a 0.84
 * deck shows in the deck as plainly as a wrong back, so the gold frame is
 * stretched to the experience shape here. It is an abstract wash, so the
 * stretch does not read; cropping it instead would cut the painted border off
 * the top and bottom.
 *
 *   node tools/print/cards.js      writes 3Q-print-cards.pdf
 *
 * Needs Playwright on the machine running it. Print at 100 per cent, on both
 * sides, flipping on the long edge. Letting the printer scale to fit makes
 * the cards the wrong size and letting it flip on the short edge puts every
 * back upside down.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// The only thing in this repository that needs something installed. The app
// has no dependencies and the checks install nothing; this is a build tool
// run by hand when the cards change, and it needs a browser to lay out
// millimetres and write a PDF. Nothing else imports it and no check runs it.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * What to print.
 *
 *   node tools/print/cards.js          everything that is not on Kate's sheet
 *   node tools/print/cards.js --new    only the cards written most recently:
 *                                      the nine experience cards and
 *                                      Winner's Dilemma
 *
 * The second one is for a table that already has the Changing World cards
 * printed and only needs what came after them.
 */
const ONLY_NEW = process.argv.includes('--new');
const OUT = join(ROOT, ONLY_NEW ? '3Q-new-cards.pdf' : '3Q-print-cards.pdf');

const PAGE_W = 210;
const PAGE_H = 297;
const TICK = 3.5;                     // length of the crop marks

/**
 * A grid of cards on a sheet, measured off Kate's own file rather than
 * chosen. Her two kinds of card are different shapes, so there are two.
 *
 * @param {number} w card width in mm
 * @param {number} h card height in mm
 * @param {number} top where the first row starts, leaving a band for the heading
 */
const grid = (w, h, top) => ({
  w, h, top, cols: 3, rows: 3, perPage: 9,
  gridW: w * 3, gridH: h * 3, left: (PAGE_W - w * 3) / 2,
});

/* Nine cards of 63.5 by 75.5mm, measured off page 4 of her file at 72dpi,
   three across and three down, butted together so one cut separates two. */
const EXPERIENCE_GRID = grid(63.5, 75.5, 40);

/* Her project cards are a different shape, 61.8 by 91.2mm, measured off page
   2 the same way. Three rows of those are 274mm, so the heading band at the
   top has to be a thin one or the third row falls off the page. */
const PROJECT_GRID = grid(61.8, 91.2, 13);

/* The experience grid is the common case, and the type sizes below are in
   millimetres against its card. */
const CARD_W = EXPERIENCE_GRID.w;

/* Type sizes measured off Kate's own printed cards on page 4 of her file, by
   rendering them and comparing the height of a line of her text against the
   height of a line of this, rather than by reading a number off a design.
   These cards sit in the same deck as hers, so the words have to be the same
   size or the new ones read as a different set. */
const TITLE_MM = 4.95;
const PIP_MM = 4.8;
const TITLE_FLOOR_MM = 2.9;           // how small a very long title may go
const RULE_START_MM = 2.6;            // where a long rule starts before it is fitted
const RULE_MAX_MM = 3.4;              // and how large it may grow, under the title
const RULE_FLOOR_MM = 1.8;            // and how small it may go

/* And the same measurement on her project cards, which are the other shape
   and carry bigger type: a title line 4.57mm tall, a blurb of about 2.8mm
   and the stat text 3.56mm, taken off page 2 of her file. The sizes below
   are what reproduce those heights. */
const PROJECT_TITLE_MM = 6.7;
const PROJECT_BLURB_MM = 3.6;
const PROJECT_PIP_MM = 4.4;
const PROJECT_TITLE_FLOOR_MM = 4.2;

const DECK_NAME = { class: 'Class', research: 'Research', social: 'Social' };

const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const b64 = (p) => readFileSync(join(ROOT, p)).toString('base64');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const world = read('data/changing-world-cards.json');
const experience = read('data/experience-cards.json');
const projects = read('data/project-cards.json');
const manifest = read('client/art/manifest.json');

const frames = {
  project: b64('client/art/frame-project.webp'),
  world: b64('client/art/frame-world.webp'),
  class: b64('client/art/frame-class.webp'),
  research: b64('client/art/frame-research.webp'),
  social: b64('client/art/frame-social.webp'),
};
const backs = Object.fromEntries(
  [...Object.keys(DECK_NAME), 'project'].map((d) => [d, b64(`client/art/back-${d}.webp`)]),
);

/** A card's drawing, or null where nobody has painted one yet. */
const drawing = (name) => {
  if (!name) return null;
  try { return b64(`client/art/cards/${name}.svg`); } catch { return null; }
};

/* ------------------------------------------------------------ what to print */

/**
 * The nine experience cards that are not on Kate's sheet. They are the ones
 * the data file numbers past the end of her printed run, and the data file
 * says which that is rather than this tool keeping a second copy of the fact.
 */
const PRINTED_BY_KATE = { class: 18, research: 15, social: 12 };

const newExperienceCards = Object.keys(DECK_NAME).flatMap((deck) =>
  experience.decks[deck].cards.slice(PRINTED_BY_KATE[deck]).map((card) => ({ ...card, deck })));

/**
 * The sections, in the order they are printed. Each one is a run of cards
 * that gets its own fronts sheet and backs sheet, so a section never shares
 * a sheet with another and you can print one of them on its own.
 */
/**
 * The Changing World cards a player with Kate's printed sheet still has to
 * cut out: the ones written since, and the ones whose wording changed on the
 * sheet they already own. Career Fair is the second kind. Her copy says the
 * swap is something a player may do, the rule says it is something they must
 * do, and a table reading the old card plays a different game.
 */
const REPRINT = new Set(['trade-day']);   // the id Career Fair was first given
for (const id of REPRINT) {
  // An id that matches nothing would drop the card from the sheet without a
  // word, and the ids do not all match the titles, so say so instead.
  if (!world.cards.some((card) => card.id === id)) {
    throw new Error(`REPRINT names ${id}, which is not a Changing World card`);
  }
}
const worldCardsNotOnTheSheet = world.cards.filter(
  (card) => card.effect?.kind === 'keepToWin' || REPRINT.has(card.id));

/* The project cards are on Kate's sheet, but at the old numbers. Every one
   of them changed, so the printed set is wrong and all twelve have to be
   cut again, whichever sheet a table already has. */
const projectCards = projects.cards.map((card) => ({ ...card, deck: 'project' }));

const SECTIONS = ONLY_NEW
  ? [
    [[...newExperienceCards, ...worldCardsNotOnTheSheet],
      'The cards added or reworded after the printed set', EXPERIENCE_GRID],
    [projectCards, 'Project cards, at the new numbers', PROJECT_GRID],
  ]
  : [
    [world.cards, 'Changing World cards', EXPERIENCE_GRID],
    [newExperienceCards, 'The nine experience cards added after the printed set', EXPERIENCE_GRID],
    [projectCards, 'Project cards, at the new numbers', PROJECT_GRID],
  ];

/**
 * One Changing World card's face. Its deck is in the data, because the
 * printed back and the deck the game deals it into have to agree and two
 * copies of that fact would not stay in step.
 */
function worldFace(card) {
  if (!card.deck) throw new Error(`${card.id} does not say which deck it goes into`);
  const art = drawing(card.id);
  // Most of these say their rule in a line or two. Winner's Dilemma says it
  // in a paragraph, because the whole point of that card is the speech you
  // make when you play it and the team wanted its wording kept word for word.
  // One size cannot hold both, so a long rule gets smaller type and a smaller
  // drawing to make room. The thresholds leave every other card as it was.
  const n = card.instruction.length;
  // Past a certain length there is no room for both, and on this card the
  // words are the point: it is read out to the table. So the drawing goes,
  // the rule gets the whole face below the blurb, and the fitting pass in
  // the browser sets it as large as that space will take.
  //
  // The others keep their drawing, but a small one. These cards are read at
  // arm's length across a table and the earlier layout gave the drawing two
  // fifths of the card and left the rule in type a third smaller than the
  // Changing World cards the team printed first. The drawing is decoration;
  // the rule is the card. So the drawing comes down to about a quarter of
  // the width and the rule gets a box of its own underneath, which the same
  // fitting pass fills.
  const wordy = n > 280;
  const z = wordy ? { line: 1.3, top: 29, bottom: 6, art: 0, artTop: 0 }
    : n > 160 ? { line: 1.25, top: 52, bottom: 6, art: 22, artTop: 30 }
      : { line: 1.25, top: 56, bottom: 7, art: 26, artTop: 31 };
  const vars = `--rule:${RULE_START_MM}mm; --line:${z.line};`
    + ` --rule-top:${z.top}%; --rule-bottom:${z.bottom}%;`
    + ` --art-w:${z.art}%; --art-top:${z.artTop}%`;
  return `<div class="face world${wordy ? ' wordy' : ''}" style="${vars};
      --frame:url('data:image/webp;base64,${frames.world}')">
    <p class="kind">Changing World card</p>
    <p class="title">${esc(card.title)}</p>
    <p class="blurb">${esc(card.blurb)}</p>
    ${art && !wordy ? `<img class="art" src="data:image/svg+xml;base64,${art}" alt="">` : ''}
    <p class="rule"><span>${esc(card.instruction)}</span></p>
  </div>`;
}

/**
 * One project card's face. A different shape from the rest, with its own
 * frame, and a blurb under the title that the experience cards do not have.
 * The three circles sit where the art manifest found them on Kate's frame,
 * same as every other card, and the numbers read "8IQ" on one line as hers
 * do. Her own printed card leaves the band between the blurb and the
 * circles empty; the drawing goes there.
 */
function projectFace(card, g) {
  const art = drawing((manifest.drawings ?? {})[card.id]);
  const pips = (manifest.frames.project?.pips ?? []);
  const numbers = ['iq', 'eq', 'fq'].map((stat, i) => {
    const place = pips[i];
    if (!place) return '';
    return `<span class="pip" style="left:${(place.x * 100).toFixed(2)}%;
      top:${(place.y * 100).toFixed(2)}%; --r:${(place.r * g.w * 2).toFixed(2)}mm">${
      card[stat]}${stat.toUpperCase()}</span>`;
  }).join('');
  return `<div class="face project" style="
      --frame:url('data:image/webp;base64,${frames.project}')">
    <p class="title">${esc(card.title)}</p>
    <p class="blurb">${esc(card.blurb)}</p>
    ${art ? `<img class="proj-art" src="data:image/svg+xml;base64,${art}" alt="">` : ''}
    ${numbers}
  </div>`;
}

/**
 * One experience card's face: the deck's own frame, the title, and the three
 * numbers sat on the pigment circles Kate painted. The circles cannot move,
 * so where the numbers go comes from the art manifest, which found them by
 * looking at her painting rather than by anyone measuring by hand.
 */
function experienceFace(card) {
  const art = drawing((manifest.drawings ?? {})[card.id]);
  const pips = (manifest.frames[card.deck]?.pips ?? []);
  // The number and its label sit on one line inside the circle, "2EQ", which
  // is how Kate printed them. Stacking the label under the number read as a
  // different card at arm's length.
  const numbers = ['iq', 'eq', 'fq'].map((stat, i) => {
    const place = pips[i];
    if (!place) return '';
    return `<span class="pip" style="left:${(place.x * 100).toFixed(2)}%;
      top:${(place.y * 100).toFixed(2)}%; --r:${(place.r * CARD_W * 2).toFixed(2)}mm">${
      card[stat]}${stat.toUpperCase()}</span>`;
  }).join('');
  // The title band stops above the drawing, and the drawing stops above the
  // painted circles. Nothing here depends on how long the title is: the
  // fitting pass in the browser shrinks the type on the cards that need it
  // and leaves the rest at Kate's size.
  const top = pips.length ? Math.min(...pips.map((pip) => pip.y - pip.r)) : 0.62;
  return `<div class="face exp" style="--pip-floor:${(top * 100).toFixed(1)}%;
      --frame:url('data:image/webp;base64,${frames[card.deck]}')">
    <p class="title">${esc(card.title)}</p>
    ${card.note ? `<p class="note">${esc(card.note)}</p>` : ''}
    ${art && !card.note ? `<img class="art exp-art" src="data:image/svg+xml;base64,${art}" alt="">` : ''}
    <span class="pips">${numbers}</span>
  </div>`;
}

const back = (card) =>
  `<div class="back" style="--back:url('data:image/webp;base64,${backs[card.deck]}')"></div>`;

/* ------------------------------------------------------------------- sheets */

/** The crop marks: short ticks in the margin at every cut line. */
const marks = (g) => {
  const out = [];
  for (let c = 0; c <= g.cols; c++) {
    const x = g.left + c * g.w;
    out.push(`<i class="tick v" style="left:${x}mm; top:${g.top - TICK - 1.5}mm"></i>`);
    out.push(`<i class="tick v" style="left:${x}mm; top:${g.top + g.gridH + 1.5}mm"></i>`);
  }
  for (let r = 0; r <= g.rows; r++) {
    const y = g.top + r * g.h;
    out.push(`<i class="tick h" style="top:${y}mm; left:${g.left - TICK - 1.5}mm"></i>`);
    out.push(`<i class="tick h" style="top:${y}mm; left:${g.left + g.gridW + 1.5}mm"></i>`);
  }
  return out.join('');
};

/**
 * One printed side.
 *
 * The backs sheet mirrors the columns, because a sheet printed on both sides
 * and flipped on its long edge turns over about the vertical line down the
 * middle. Get that wrong and every back is behind the wrong face.
 */
function sheet(cards, kind, heading, g) {
  const cells = [];
  for (let i = 0; i < cards.length; i++) {
    const row = Math.floor(i / g.cols);
    const col = i % g.cols;
    const at = kind === 'backs' ? g.cols - 1 - col : col;
    const x = g.left + at * g.w;
    const y = g.top + row * g.h;
    cells.push(`<div class="cell" style="left:${x}mm; top:${y}mm;`
      + ` width:${g.w}mm; height:${g.h}mm">`
      + (kind === 'backs' ? back(cards[i]) : faceOf(cards[i], g))
      + `</div>`);
  }
  return `<div class="sheet" style="--heading-left:${g.left}mm">
    <p class="heading">${heading}</p>
    ${marks(g)}${cells.join('')}
  </div>`;
}

const faceOf = (card, g) => (card.deck === 'project' ? projectFace(card, g)
  : card.instruction ? worldFace(card) : experienceFace(card));

/** A run of cards becomes face sheet, back sheet, face sheet, back sheet. */
function sheetsFor(cards, what, g) {
  const pages = [];
  for (let i = 0; i < cards.length; i += g.perPage) pages.push(cards.slice(i, i + g.perPage));
  return pages.flatMap((group, n) => {
    const which = pages.length > 1 ? ` ${n + 1} of ${pages.length}` : '';
    return [
      sheet(group, 'faces', `${what}, fronts${which}. Print at 100%, on both sides, flipped on the long edge.`, g),
      sheet(group, 'backs', `${what}, backs${which}. This is the other side of the sheet before it. Do not print it on its own.`, g),
    ];
  });
}

const page = `<!doctype html><meta charset="utf-8">
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body {
    font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua",
                 Georgia, "Times New Roman", serif;
    color: #2b2320;
  }

  .sheet {
    position: relative;
    width: ${PAGE_W}mm; height: ${PAGE_H}mm;
    break-after: page;
    overflow: hidden;
  }
  .sheet:last-of-type { break-after: auto; }
  .heading {
    position: absolute;
    left: var(--heading-left, 10mm); right: var(--heading-left, 10mm); top: 2.5mm;
    margin: 0;
    font-size: 3.1mm;
    line-height: 1.35;
    color: #6f5d54;
  }

  /* Cut on the ticks. The cards butt against each other, so one straight cut
     all the way across takes the edge off two of them at once and the two
     sides come apart together. */
  .tick { position: absolute; background: #b9b0a0; }
  .tick.v { width: 0.2mm; height: ${TICK}mm; }
  .tick.h { height: 0.2mm; width: ${TICK}mm; }

  .cell { position: absolute; }
  .face {
    position: absolute; inset: 0;
    background: var(--frame) center / 100% 100% no-repeat;
  }
  /* Kate's back art carries a white margin of its own, which would leave a
     pale rim round every cut card. Blown up a few per cent the paint reaches
     the cut line instead, and what gets lost is margin. */
  .back {
    position: absolute; inset: 0;
    background: var(--back) center / 105% 105% no-repeat;
  }

  /* ---- the gold Changing World face ---- */
  .world .kind {
    position: absolute; left: 8%; right: 8%; top: 6.5%;
    margin: 0; text-align: center;
    font-size: 2mm; letter-spacing: 0.08em; text-transform: uppercase;
    color: #9a7b45;
  }
  .world .title {
    position: absolute; left: 8%; right: 8%; top: 12.5%;
    margin: 0; text-align: center;
    font-size: 3.5mm; line-height: 1.15; text-wrap: balance;
  }
  .world .blurb {
    position: absolute; left: 10%; right: 10%; top: 19.5%;
    margin: 0; text-align: center;
    font-size: 2.5mm; line-height: 1.2;
    font-style: italic; color: #5a4a42; text-wrap: balance;
  }
  /* Every rule gets a box rather than a line anchored to the bottom edge, so
     the fitting pass has something to fill and the type comes out as large
     as the card can carry instead of as small as the first guess was. */
  .world .rule {
    position: absolute; left: 9%; right: 9%;
    top: var(--rule-top, 56%); bottom: var(--rule-bottom, 7%);
    margin: 0; text-align: center;
    display: flex; align-items: center; justify-content: center;
    font-size: var(--rule, 2.6mm); line-height: var(--line, 1.25);
    text-wrap: pretty;
  }
  /* Measured by the fitting pass. A block, not an inline run, because an
     inline box reports the height of its font rather than of its lines, and
     a flex item centred in its box overflows above the top edge where
     scrollHeight cannot see it. */
  .world .rule > span { display: block; }

  /* ---- a project face ----
     Her project card is the other shape and carries bigger type. The title
     sits a third of the way down with the blurb under it, the circles are
     where her frame paints them, and the band between is where the drawing
     goes on a card she left empty. */
  /* A box, not a line, so a title that runs to two lines has somewhere to
     go and the fitting pass has something to fit it to. */
  .project .title {
    position: absolute; left: 9%; right: 9%; top: 22%;
    height: 16%;
    margin: 0; text-align: center;
    display: flex; align-items: center; justify-content: center;
    font-size: var(--title, ${PROJECT_TITLE_MM}mm); line-height: 1.15;
    text-wrap: balance;
  }
  .project .blurb {
    position: absolute; left: 11%; right: 11%; top: 39%;
    margin: 0; text-align: center;
    font-size: ${PROJECT_BLURB_MM}mm; line-height: 1.2;
    font-style: italic; color: #5a4a42; text-wrap: balance;
  }
  .project .proj-art {
    position: absolute; left: 50%; top: 58%;
    transform: translate(-50%, -50%);
    width: 20%; aspect-ratio: 1;
  }
  .project .pip { font-size: ${PROJECT_PIP_MM}mm; }

  /* ---- an experience face ----
     Measured off page 4 of Kate's own file: her titles set at about 4.7mm and
     her IQ, EQ and FQ at about 4.6mm on one line. These cards get shuffled in
     with hers, so they are set to the same sizes and only shrink where a long
     title will not otherwise fit. */
  .exp .title {
    position: absolute; left: 9%; right: 9%; top: 11%;
    height: 27%;
    margin: 0; text-align: center;
    display: flex; align-items: center; justify-content: center;
    font-size: var(--title, ${TITLE_MM}mm); line-height: 1.2; text-wrap: balance;
  }
  .exp .note {
    position: absolute; left: 12%; right: 12%; top: 39.5%;
    margin: 0; text-align: center;
    font-size: 2.6mm; line-height: 1.2; font-style: italic; color: #5a4a42;
  }
  .pip {
    position: absolute;
    transform: translate(-50%, -50%);
    width: var(--r); height: var(--r);
    display: flex; align-items: center; justify-content: center;
    line-height: 1;
    font-size: var(--pip-size, ${PIP_MM}mm);
  }

  /* The drawing sits above the painted circles on an experience card, and in
     the open middle on a Changing World card. */
  .art {
    position: absolute;
    left: 50%; top: var(--art-top, 38%);
    transform: translateX(-50%);
    width: var(--art-w, 40%);
    height: auto;
  }
  /* Between the title and the painted circles, and small: on the card Kate
     printed there is no drawing at all, so this has to earn the room it takes
     rather than push the words down. */
  .exp-art { top: 41%; width: 21%; }
</style>
${SECTIONS.flatMap(([cards, what, g]) => sheetsFor(cards, what, g)).join('')}`;

const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent(page, { waitUntil: 'networkidle' });
await tab.waitForTimeout(700);

/**
 * Make the words fit, on the page rather than by guessing here.
 *
 * Kate's titles set at about 4.7mm and most of these do too, but a card
 * whose title is a whole sentence will not take that size in the band above
 * the drawing. Rather than pick thresholds by eye and watch them rot as soon
 * as somebody writes a longer card, every title starts at her size and the
 * ones that overflow are stepped down until they fit. The browser is already
 * open and it is the thing that actually knows how wide the words came out.
 */
const fitted = await tab.evaluate(({ start, floor, projectStart, projectFloor,
  ruleStart, ruleMax, ruleFloor }) => {
  const shrunk = [];
  for (const [sel, from, down] of [['.exp .title', start, floor],
    ['.project .title', projectStart, projectFloor]]) {
    for (const title of document.querySelectorAll(sel)) {
      let size = from;
      while (title.scrollHeight > title.clientHeight + 1 && size > down) {
        size = Math.round((size - 0.05) * 20) / 20;
        title.style.fontSize = `${size}mm`;
      }
      if (size < from) shrunk.push({ what: 'title', text: title.textContent.trim(), size, from });
    }
  }
  // A long rule gets the whole face below the blurb, so the size it ships
  // with is a starting guess and usually a small one. Grow it until the words
  // no longer fit the box, then step back to the last size that did. Growing
  // first is the half that was missing: without it the card was set at
  // whatever the guess happened to be and the rest of the face stayed empty.
  for (const rule of document.querySelectorAll('.world .rule')) {
    const text = rule.firstElementChild;
    const fits = () => text.offsetHeight <= rule.clientHeight + 1;
    let size = ruleStart;
    while (fits() && size < ruleMax) {
      size = Math.round((size + 0.05) * 20) / 20;
      rule.style.fontSize = `${size}mm`;
    }
    while (!fits() && size > ruleFloor) {
      size = Math.round((size - 0.05) * 20) / 20;
      rule.style.fontSize = `${size}mm`;
    }
    shrunk.push({ what: 'rule', text: rule.closest('.face').querySelector('.title').textContent.trim(), size });
  }
  return shrunk;
}, {
  start: TITLE_MM, floor: TITLE_FLOOR_MM,
  projectStart: PROJECT_TITLE_MM, projectFloor: PROJECT_TITLE_FLOOR_MM,
  ruleStart: RULE_START_MM, ruleMax: RULE_MAX_MM, ruleFloor: RULE_FLOOR_MM,
});
await tab.waitForTimeout(200);

const pdf = await tab.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true });
writeFileSync(OUT, pdf);
await browser.close();

const byDeck = (list) => [...Object.keys(DECK_NAME), 'project']
  .map((d) => [list.filter((c) => c.deck === d).length, d])
  .filter(([n]) => n > 0)
  .map(([n, d]) => `${n} ${d}`).join(', ');
console.log(`wrote ${basename(OUT)}, three by three to a sheet`);
for (const [cards, what] of SECTIONS) {
  console.log(`  ${cards.length} ${what.toLowerCase()} (${byDeck(cards)})`);
}
const titles = fitted.filter((row) => row.what === 'title');
if (titles.length) {
  console.log('  titles set below the size Kate printed so the words would fit:');
  for (const row of titles) console.log(`    ${row.size}mm, from ${row.from}mm  ${row.text}`);
}
for (const row of fitted.filter((f) => f.what === 'rule')) {
  console.log(`  ${row.text} set its rule at ${row.size}mm, as large as the face takes`);
}
