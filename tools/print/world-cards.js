/**
 * The Changing World cards, front and back, ready to print, cut and fold.
 *
 * Kate's printed set (art-source/3Q_all_cards.pdf) has the board, the backs,
 * the projects and the three experience decks. It has no Changing World
 * cards: she had not drawn them when that file was made.
 *
 * Three things this has to get right that the app does not care about.
 *
 * A back. A Changing World card is shuffled into one of the three experience
 * decks, so from behind it has to be that deck's back or everyone sees it
 * coming. There is no Changing World back and there should not be one. The
 * app uses the project back for them, which is arbitrary and harmless there
 * because a Changing World card is never face down on screen.
 *
 * A shape. The gold frame is 0.67 wide to tall, the same shape as a project
 * card. The experience cards are 0.82. A 0.67 card in a 0.82 deck shows in
 * the deck as plainly as a wrong back, so the gold frame is stretched to
 * 0.82 here. It is an abstract wash, so the stretch does not read; cropping
 * it instead would cut the painted border off the top and bottom.
 *
 * A deck each. A printed card has one back and so lives in one deck for
 * good, so the game deals each Changing World card into the deck its own
 * data names rather than one picked at random. That field is the single
 * place the fact lives; this tool reads it rather than keeping a copy.
 * Kate's note on the call was three for each category, and the grouping is
 * by what each card's effect is about, which is the team's to change.
 *
 *   node tools/print/world-cards.js      writes 3Q-world-cards.pdf
 *
 * Needs Playwright on the machine running it. Print at 100 per cent; letting
 * the printer scale to fit makes the cards the wrong size.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// The only thing in this repository that needs something installed. The app
// has no dependencies and the checks install nothing; this is a build tool
// run by hand when the cards change, and it needs a browser to lay out
// millimetres and write a PDF. Nothing else imports it and no check runs it.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, '3Q-world-cards.pdf');

/* An experience card's shape, because that is the deck these go into. */
const ASPECT = 0.82;
const CARD_W = 63;
const CARD_H = Math.round(CARD_W / ASPECT);   // 77mm

const data = JSON.parse(readFileSync(join(ROOT, 'data', 'changing-world-cards.json'), 'utf8'));

/**
 * The two from Kate's doc the app does not run yet. Both need a Changing
 * World card that stays on the table and collects cards across turns, which
 * the engine has no idea about, so they are not in data/ where the app would
 * deal them and do nothing. A person at a table can just follow the rule.
 */
const NOT_IN_THE_APP = [
  {
    id: 'specialization',
    title: 'Specialization',
    deck: 'class',                // matching class cards are put on it
    blurb: 'Two of the same, and the room listens.',
    instruction: 'First player to put two matching subject class cards on this card '
      + 'uses it to finish a project at once and take all the credit.',
  },
  {
    id: 'phd-defense',
    title: 'PhD Defense',
    deck: 'research',             // research cards are put on it
    blurb: 'Years of it, defended in an afternoon.',
    instruction: 'First player to put three research cards on this card uses it to '
      + 'finish a project at once and take all the credit.',
  },
];

/**
 * Which deck each card is shuffled into, and so which back it is printed on.
 * The seven the app runs carry it in data/, which is where the game reads it
 * too: the printed back and the deck the card is dealt into have to agree,
 * and two copies of that fact would not stay in step. Only the two the app
 * does not run are named here, beside the cards themselves.
 */
const DECK_OF = Object.fromEntries([
  ...data.cards.map((c) => [c.id, c.deck]),
  ...NOT_IN_THE_APP.map((c) => [c.id, c.deck]),
]);

for (const [id, deck] of Object.entries(DECK_OF)) {
  if (!deck) throw new Error(`${id} does not say which deck it goes into`);
}

const DECK_NAME = { class: 'Class', research: 'Research', social: 'Social' };

const b64 = (p) => readFileSync(join(ROOT, p)).toString('base64');
const frame = b64('client/art/frame-world.webp');
const backs = Object.fromEntries(
  Object.keys(DECK_NAME).map((d) => [d, b64(`client/art/back-${d}.webp`)]),
);
const drawing = (id) => {
  try { return b64(`client/art/cards/${id}.svg`); } catch { return null; }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One card as a strip: face on the left, its back on the right, fold between. */
const strip = (c) => {
  const art = drawing(c.id);
  const deck = DECK_OF[c.id];
  return `<div class="strip">
    <div class="half face">
      <div class="text">
        <p class="title">${esc(c.title)}</p>
        <p class="blurb">${esc(c.blurb)}</p>
      </div>
      ${art ? `<img class="art" src="data:image/svg+xml;base64,${art}" alt="">` : ''}
      <p class="rule">${esc(c.instruction)}</p>
    </div>
    <div class="half back" style="--back: url('data:image/webp;base64,${backs[deck]}')"></div>
  </div>`;
};

const ALL = [...data.cards, ...NOT_IN_THE_APP];
const byDeck = (deck) => ALL.filter((c) => DECK_OF[c.id] === deck);

const page = `<!doctype html><meta charset="utf-8">
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body {
    font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua",
                 Georgia, "Times New Roman", serif;
    color: #2b2320;
  }
  .sheet { break-after: page; }
  .sheet:last-of-type { break-after: auto; }
  h2 { margin: 0 0 1mm; font-size: 4.4mm; font-weight: normal; }
  .how { margin: 0 0 5mm; font-size: 2.9mm; color: #6f5d54; }
  .strips { display: flex; flex-direction: column; gap: 5mm; align-items: flex-start; }

  /* Cut round the outside, fold down the middle, glue. No duplex printing and
     no hoping the two sides line up. */
  .strip {
    display: flex;
    width: ${CARD_W * 2}mm;
    height: ${CARD_H}mm;
    outline: 0.2mm dashed #c9c2b4;
    outline-offset: 1mm;
    break-inside: avoid;
    position: relative;
  }
  .strip::after {
    content: "";
    position: absolute;
    left: ${CARD_W}mm; top: 0; bottom: 0;
    border-left: 0.2mm solid #b9b0a0;
  }
  .half { width: ${CARD_W}mm; height: ${CARD_H}mm; position: relative; }
  .face { background: url("data:image/webp;base64,${frame}") center / 100% 100% no-repeat; }
  .back { background: var(--back) center / 100% 100% no-repeat; }

  .text {
    position: absolute;
    left: 10%; right: 10%; top: 11%;
    text-align: center;
    display: grid;
    gap: 1mm;
  }
  .title { margin: 0; font-size: 3.4mm; line-height: 1.15; text-wrap: balance; }
  .blurb {
    margin: 0; font-size: 2.5mm; line-height: 1.2;
    font-style: italic; color: #5a4a42; text-wrap: balance;
  }
  .art {
    position: absolute;
    left: 50%; top: 36%;
    transform: translateX(-50%);
    width: 42%;
    height: auto;
  }
  .rule {
    position: absolute;
    left: 10%; right: 10%; bottom: 8%;
    margin: 0;
    text-align: center;
    font-size: 2.6mm;
    line-height: 1.25;
    text-wrap: balance;
  }
  .note { margin: 5mm 0 0; font-size: 2.7mm; color: #6f5d54; }
</style>
${Object.keys(DECK_NAME).map((deck) => {
  const cards = byDeck(deck);
  if (cards.length === 0) return '';
  return `<div class="sheet">
    <h2>Shuffle these ${cards.length} into the <b>${DECK_NAME[deck]}</b> deck</h2>
    <p class="how">Cut round the dashed line. Fold on the solid line down the middle, so the
      ${DECK_NAME[deck]} back ends up behind the face, and glue. Print at 100%, no scaling to fit.</p>
    <div class="strips">${cards.map(strip).join('')}</div>
    ${cards.some((c) => NOT_IN_THE_APP.some((n) => n.id === c.id))
      ? '<p class="note">Specialization and PhD Defense are played by hand: the digital version does not run them yet.</p>'
      : ''}
  </div>`;
}).join('')}`;

const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent(page, { waitUntil: 'networkidle' });
await tab.waitForTimeout(700);
const pdf = await tab.pdf({
  format: 'A4', printBackground: true,
  margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
});
writeFileSync(OUT, pdf);
await browser.close();
console.log(`wrote ${ALL.length} Changing World cards, front and back, to 3Q-world-cards.pdf`
  + ` at ${CARD_W}x${CARD_H}mm`
  + ` (${Object.keys(DECK_NAME).map((d) => `${byDeck(d).length} ${d}`).join(', ')})`);
