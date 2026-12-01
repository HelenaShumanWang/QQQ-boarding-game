/**
 * A sheet of the Changing World cards, ready to print and cut.
 *
 * Kate's printed set (art-source/3Q_all_cards.pdf) has the board, the backs,
 * the projects and the three experience decks. It has no Changing World
 * cards: she had not drawn them when that file was made, and the app paints
 * them on a gold and cream frame cut from her board. This builds the missing
 * sheet from the same frame, the same words in data/, and the same
 * watercolour drawings the app uses, so the printed card and the card on
 * screen say and show the same thing.
 *
 *   node tools/print/world-cards.js      writes 3Q-world-cards.pdf
 *
 * Needs Playwright on the machine running it. Print the result at 100 per
 * cent; letting the printer scale it to fit makes the cards the wrong size
 * and they will not match the rest of the deck.
 *
 * One thing still open: these are shuffled into the three experience decks,
 * so a printed Changing World card has to be the same size as an experience
 * card or it shows in the deck. The gold frame is 0.67 wide to tall and the
 * experience frames are 0.84, so this prints at the gold frame's own shape
 * and the frame needs repainting at the other one before a real set is cut.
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

/* A poker card, which is what the rest of the set is sized for. The frame is
   0.6697 wide to tall, so the picture is let into the card rather than
   stretched to it. */
const ASPECT = 0.6697;          // the gold frame's own shape, from the manifest
const CARD_W = 63;
const CARD_H = Math.round(CARD_W / ASPECT);   // 94mm, so the cut line matches
                                              // the painting instead of
                                              // slicing 3mm off each end

const data = JSON.parse(readFileSync(join(ROOT, 'data', 'changing-world-cards.json'), 'utf8'));

/**
 * The two from Kate's doc that the app does not run yet. Both need a
 * Changing World card that stays on the table and collects cards across
 * turns, which the engine has no idea about, so they are not in data/ where
 * the app would deal them and do nothing. A person at a table can simply
 * follow the rule, so a printed set should have all nine.
 */
const NOT_IN_THE_APP = [
  {
    id: 'specialization',
    title: 'Specialization',
    blurb: 'Two of the same, and the room listens.',
    instruction: 'First player to put two matching subject class cards on this card '
      + 'uses it to finish a project at once and take all the credit.',
  },
  {
    id: 'phd-defense',
    title: 'PhD Defense',
    blurb: 'Years of it, defended in an afternoon.',
    instruction: 'First player to put three research cards on this card uses it to '
      + 'finish a project at once and take all the credit.',
  },
];
const frame = readFileSync(join(ROOT, 'client', 'art', 'frame-world.webp')).toString('base64');
const drawing = (id) => {
  try {
    return readFileSync(join(ROOT, 'client', 'art', 'cards', `${id}.svg`)).toString('base64');
  } catch { return null; }
};

const ALL = [...data.cards, ...NOT_IN_THE_APP];

const chunk = (list, n) => list.reduce((out, item, i) => {
  if (i % n === 0) out.push([]);
  out[out.length - 1].push(item);
  return out;
}, []);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const card = (c) => {
  const art = drawing(c.id);
  return `<div class="card">
    <div class="face">
      <div class="text">
        <p class="title">${esc(c.title)}</p>
        <p class="blurb">${esc(c.blurb)}</p>
      </div>
      ${art ? `<img class="art" src="data:image/svg+xml;base64,${art}" alt="">` : ''}
      <p class="rule">${esc(c.instruction)}</p>
    </div>
  </div>`;
};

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
  /* Six to a page, in explicit pages. Letting the grid flow freely split a
     card across the page break and left its cut line stranded at the foot
     of the sheet. */
  /* A fixed height, not just a break. Letting the page size itself left the
     top edge of the next sheet's first card printed at the foot of this one,
     a stray cut line pointing at nothing. 277mm is A4 less the 10mm margins. */
  .page {
    height: 277mm;
    overflow: hidden;
    break-after: page;
    break-inside: avoid;
    /* Two rows of 94mm leave 80mm over. Centred, that is even margin top and
       bottom rather than the cards shoved to the top of the paper. */
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4mm;
  }
  .page:last-of-type { break-after: auto; }
  /* Two to a row, not three. Three 63mm cards with gaps between them come
     to 197mm, and A4 less its margins is 190mm, so the outer column of
     every row was being cut off at the paper's edge. Two rows of two leaves
     room to get a blade in without touching the next card. */
  .sheet {
    display: grid;
    grid-template-columns: repeat(2, ${CARD_W}mm);
    gap: 6mm;
    justify-content: center;
  }
  /* A hairline box so the cards can be cut apart. It prints, the frame's own
     ragged watercolour edge does not reach it, and nothing of the card is
     lost to the blade. */
  .card {
    width: ${CARD_W}mm;
    height: ${CARD_H}mm;
    outline: 0.2mm dashed #c9c2b4;
    outline-offset: 0.8mm;
    display: grid;
    place-items: center;
    break-inside: avoid;
  }
  .face {
    position: relative;
    width: ${CARD_W}mm;
    height: ${CARD_H}mm;
    background: url("data:image/webp;base64,${frame}") center / 100% 100% no-repeat;
  }
  .text {
    position: absolute;
    left: 11%; right: 11%; top: 13%;
    text-align: center;
    display: grid;
    gap: 1.1mm;
  }
  .title { margin: 0; font-size: 3.5mm; line-height: 1.16; text-wrap: balance; }
  .blurb {
    margin: 0; font-size: 2.6mm; line-height: 1.22;
    font-style: italic; color: #5a4a42; text-wrap: balance;
  }
  .art {
    position: absolute;
    left: 50%;
    top: 36%;
    transform: translateX(-50%);
    width: 52%;
    height: auto;
  }
  /* The instruction is what a player actually has to do, so it sits on its
     own near the foot where the other decks keep their pigment circles. */
  .rule {
    position: absolute;
    left: 12%; right: 12%; bottom: 11%;
    margin: 0;
    text-align: center;
    font-size: 2.7mm;
    line-height: 1.26;
    text-wrap: balance;
  }
  .note {
    margin: 4mm 0 0;
    font-size: 2.8mm;
    color: #6f5d54;
    text-align: center;
  }
</style>
${chunk(ALL, 4).map((group, i, all) => `<div class="page">
  <div class="sheet">${group.map(card).join('')}</div>
  <p class="note">3Q Changing World cards, sheet ${i + 1} of ${all.length}. Nine cards.
     Cut on the dashed line. Print at 100%, no scaling to fit.<br>
     Specialization and PhD Defense are played by hand: the digital version does not run them yet.</p>
</div>`).join('')}`;

const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent(page, { waitUntil: 'networkidle' });
await tab.waitForTimeout(600);
const pdf = await tab.pdf({ format: 'A4', printBackground: true, margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } });
writeFileSync(OUT, pdf);
await browser.close();
console.log(`wrote ${ALL.length} Changing World cards to 3Q-world-cards.pdf`
  + ` at ${CARD_W}x${CARD_H}mm`
  + ` (${data.cards.length} the app runs, ${NOT_IN_THE_APP.length} played by hand)`);
