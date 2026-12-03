/**
 * 3Q card art — the cards written after Kate's printed sheet. Painted in the
 * ragged watercolour technique, same hand as scenes-reference.js: a handful
 * of pale washes, nothing outlined, nothing black, bare paper left as a hole
 * cut in a wash rather than painted on top, and one object per card so the
 * thing still reads in a player's hand at thumbnail size.
 *
 *   winners-dilemma         the prize already out of its box, lid still off
 *   go-to-office-hours      a door left ajar with the lamp on inside
 *   paper-covered-in-notes  your draft back again, marked all over
 *   explain-to-your-family  the napkin you drew it on, pen still lying there
 *   call-home               the handset off the hook, cord hanging
 *   sit-with-a-friend       one blanket round the two of you
 *   say-yes                 the paper plane, already let go
 *   cook-for-the-floor      the big pot, far more than one person eats
 *   homesick-on-a-sunday    rain down the window and one light a long way off
 *   watch-the-sunrise       the sun coming up and nobody gone to bed
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

const n = (v) => Number(v).toFixed(2);

// a hole cut in a wash so the paper shows through; use with fill-rule evenodd
function hole(cx, cy, r) {
  return ` M ${n(cx - r)} ${n(cy)} a ${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0`
    + ` a ${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0 Z`;
}

// a ring of wash with bare paper inside. Never let the band below about 5
// units: thinner than that and the displacement bites straight through.
function donut(cx, cy, rOut, rIn) {
  return `M ${n(cx - rOut)} ${n(cy)} a ${n(rOut)} ${n(rOut)} 0 1 0 ${n(rOut * 2)} 0`
    + ` a ${n(rOut)} ${n(rOut)} 0 1 0 ${n(-rOut * 2)} 0 Z`
    + hole(cx, cy, rIn);
}

// a blot of wet colour
function dab(p, cx, cy, rx, ry, rot, hue) {
  return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"`
    + ` transform="rotate(${rot} ${n(cx)} ${n(cy)})" fill="${fill(p, hue, true)}"/>`;
}

// a five pointed star, fat enough in the waist to survive the nibble
function fiveStar(cx, cy, r, inner = 0.46) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    pts.push(`${n(cx + Math.cos(a) * rr)} ${n(cy + Math.sin(a) * rr)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

// a short stroke of wet colour, used for marks and rain
function stroke(x1, y1, x2, y2, w, hue, opacity = 0.42) {
  return `<path d="M ${n(x1)} ${n(y1)} L ${n(x2)} ${n(y2)}" fill="none"`
    + ` stroke="${HUE[hue]}" stroke-opacity="${opacity}" stroke-width="${n(w)}"`
    + ` stroke-linecap="round"/>`;
}

// a ruled line of writing on a page
function line(p, x, y, w, h = 2.2) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}"`
    + ` fill="${fill(p, 'sepia')}" opacity="0.5"/>`;
}

/* ------------------------------------------------------- winners-dilemma */
// The prize is already out of the box and the lid is still off, which is the
// whole card: nobody earned this, it was handed over. A five pointed star
// rather than a trophy, because the star is what this game pays out in.

function winnersDilemma(p) {
  const glow = `<ellipse cx="46" cy="34" rx="33" ry="30" fill="url(#${p}shine)"/>`;

  // The box, open, seen slightly from above. Low and to the left, so the
  // star has the top of the card to itself: a lid laid across the middle
  // read as a shelf with something balanced on it.
  const box = `<g>
      <path d="M 14 64 L 66 64 L 61 93 L 19 93 Z" fill="${fill(p, 'gold')}"/>
      <path d="M 18 64 L 62 64 L 60.5 73 L 19.5 73 Z" fill="${fill(p, 'cream')}"/>
    </g>`;

  // the lid, propped against the side of the box rather than over it
  const lid = `<g transform="rotate(16 80 80)">
      <path d="M 66 62 L 94 62 L 94 94 L 66 94 Z" fill="${fill(p, 'cream')}"/>
      <path d="M 66 62 L 94 62 L 94 68 L 66 68 Z" fill="${fill(p, 'gold')}"/>
    </g>`;

  const prize = `<path d="${fiveStar(46, 32, 23)}" fill="${fill(p, 'gold', true)}"/>`;

  return {
    shadow: `<ellipse cx="48" cy="95" rx="34" ry="4.4" fill="${fill(p, 'gold')}" opacity="0.34"/>`,
    body: [`<g>${glow}</g>`, prize, box, lid],
    detail: [
      // the ribbon it was tied with, slack now and hanging over the edge
      `<g>${stroke(40, 66, 40, 93, 2.4, 'pink', 0.38)}
          ${stroke(22, 78, 58, 78, 2.2, 'pink', 0.3)}</g>`,
      `<circle cx="46" cy="30" r="3.6" fill="${HUE.cream}" opacity="0.6"/>`,
    ],
    extraDefs: `<radialGradient id="${p}shine" cx="0.5" cy="0.44" r="0.56">
        <stop offset="0" stop-color="#f4dca8" stop-opacity="0.8"/>
        <stop offset="0.55" stop-color="${HUE.gold}" stop-opacity="0.34"/>
        <stop offset="1" stop-color="${HUE.gold}" stop-opacity="0"/>
      </radialGradient>`,
  };
}

/* ------------------------------------------------------ go-to-office-hours */
// The door left ajar, the lamp on inside and a wedge of warm floor coming
// out of it. You have not gone in yet. That is the hard part of the card.

function officeHours(p) {
  // The light that gets out of the gap. Not a wedge: a wedge of light drawn
  // as a wedge turns into a tent at thumbnail size, which is the same trap
  // the stage card fell into. A soft glow down the opening instead, and a
  // pool of it on the floor.
  const spill = `<g>
      <ellipse cx="60" cy="52" rx="26" ry="44" fill="url(#${p}warm)"/>
      <ellipse cx="68" cy="88" rx="26" ry="7" fill="url(#${p}warm)"/>
    </g>`;

  const jamb = `<path d="M 16 8 L 64 8 L 64 92 L 16 92 Z" fill="${fill(p, 'sepia')}" opacity="0.5"/>`;
  const gap = `<path d="M 52 12 L 60 14 L 60 90 L 52 90 Z" fill="${fill(p, 'gold', true)}"/>`;
  const door = `<path d="M 20 12 L 52 12 L 52 90 L 20 90 Z" fill="${fill(p, 'blue')}"/>`;

  return {
    shadow: null,
    body: [`<g>${spill}</g>`, jamb, `<g>${gap}${door}</g>`],
    detail: [
      // the handle, and the card taped up with the hours on it
      `<g><circle cx="46" cy="52" r="2.8" fill="${fill(p, 'gold')}"/>
          <rect x="26" y="26" width="18" height="13" rx="1.4" fill="${fill(p, 'cream')}"/>
          ${line(p, 28.5, 29.5, 13, 1.7)}${line(p, 28.5, 33, 9, 1.7)}</g>`,
      `<g>${stroke(70, 36, 74, 30, 2, 'gold', 0.4)}${stroke(78, 44, 83, 39, 2, 'gold', 0.34)}</g>`,
    ],
    extraDefs: `<radialGradient id="${p}warm" cx="0.42" cy="0.45" r="0.6">
        <stop offset="0" stop-color="#f4dca8" stop-opacity="0.8"/>
        <stop offset="0.52" stop-color="${HUE.gold}" stop-opacity="0.34"/>
        <stop offset="1" stop-color="${HUE.gold}" stop-opacity="0"/>
      </radialGradient>`,
  };
}

/* -------------------------------------------------- paper-covered-in-notes */
// Your draft, handed back. The writing you did is grey and even; everything
// written on top of it is pink, slanted and in the margin, which is exactly
// how it feels to open it.

function paperWithNotes(p) {
  const sheet = `<path d="M 22 8 L 74 8 L 80 18 L 80 92 L 22 92 Z" fill="${fill(p, 'cream')}"/>`;
  // the corner folded back where somebody turned the page
  const fold = `<path d="M 74 8 L 80 18 L 72 17 Z" fill="${fill(p, 'paper')}"/>`;

  const typed = `<g>${[26, 33, 40, 47, 54, 61, 68, 75]
    .map((y, i) => line(p, 27, y, i % 3 === 2 ? 32 : 45, 2.1)).join('')}</g>`;

  // the marking: a ring round something, a line through something else, and
  // a note squeezed up the right hand margin
  const marks = `<g>
      <path fill-rule="evenodd" d="${donut(44, 41, 15, 9.5)}" fill="${fill(p, 'pink')}"
            opacity="0.5" transform="rotate(-8 44 41)"/>
      ${stroke(27, 63, 58, 61, 2.4, 'pink', 0.5)}
      ${stroke(29, 77, 52, 75, 2.4, 'pink', 0.45)}
    </g>`;

  return {
    shadow: `<ellipse cx="52" cy="94" rx="30" ry="3.8" fill="${fill(p, 'gold')}" opacity="0.34"/>`,
    body: [sheet, fold, marks],
    detail: [
      typed,
      // the question marks up the margin, as ticks rather than letters: at
      // this size a drawn question mark fills in solid and reads as a blot
      `<g>${stroke(84, 24, 88, 30, 2, 'pink', 0.5)}${stroke(88, 30, 84, 36, 2, 'pink', 0.5)}
          ${stroke(84, 50, 88, 56, 2, 'pink', 0.45)}${stroke(88, 56, 84, 62, 2, 'pink', 0.45)}</g>`,
    ],
  };
}

/* ------------------------------------------------- explain-to-your-family */
// Whatever you were trying to say, drawn on the napkin at the kitchen table,
// because that is where the explaining actually happens. Three circles, two
// arrows, and the pen you borrowed still lying across it.

function explainToFamily(p) {
  const napkin = `<path d="M 14 20 L 86 16 L 90 84 L 18 88 Z" fill="${fill(p, 'cream')}"/>`;
  // the creases from where it was folded in four
  const creases = `<g>
      ${stroke(52, 18, 54, 86, 1.6, 'sepia', 0.18)}
      ${stroke(16, 53, 89, 50, 1.6, 'sepia', 0.18)}
    </g>`;

  const diagram = `<g fill="${fill(p, 'blue')}" opacity="0.72">
      <path fill-rule="evenodd" d="${donut(32, 38, 10.5, 5.5)}"/>
      <path fill-rule="evenodd" d="${donut(66, 36, 10.5, 5.5)}"/>
      <path fill-rule="evenodd" d="${donut(49, 68, 10.5, 5.5)}"/>
    </g>`;

  const arrows = `<g>
      ${stroke(43, 37, 55, 36, 2, 'blue', 0.5)}
      ${stroke(51, 33, 56, 36.5, 1.8, 'blue', 0.5)}
      ${stroke(51, 40, 56, 36.5, 1.8, 'blue', 0.5)}
      ${stroke(63, 46, 54, 57, 2, 'blue', 0.5)}
      ${stroke(58, 52, 53.5, 58, 1.8, 'blue', 0.5)}
      ${stroke(49, 53, 53.5, 58, 1.8, 'blue', 0.5)}
    </g>`;

  const pen = `<g transform="rotate(26 62 80)">
      <rect x="38" y="77.5" width="46" height="5" rx="2.5" fill="${fill(p, 'green')}"/>
      <path d="M 84 77.5 L 92 80 L 84 82.5 Z" fill="${fill(p, 'sepia')}"/>
    </g>`;

  return {
    shadow: `<ellipse cx="52" cy="92" rx="36" ry="4" fill="${fill(p, 'gold')}" opacity="0.3"/>`,
    body: [napkin, diagram, pen],
    detail: [creases, arrows],
  };
}

/* --------------------------------------------------------------- call-home */
// The handset lifted off the cradle, cord hanging slack. A mobile phone is
// already on another card and a flat rectangle says nothing anyway; this
// shape still means a call to somebody.

function callHome(p) {
  // The handset. The bar has to bow upward and the two ends have to turn
  // down off it, or the thing reads as a dumbbell lying on its side.
  const handset = `<g transform="rotate(-8 50 36)">
      <path d="M 20 40 C 24 16 76 16 80 40 L 70 42 C 66 26 34 26 30 42 Z"
            fill="${fill(p, 'pink')}"/>
      <path d="M 14 38 L 34 38 L 31 52 C 31 56 17 56 17 52 Z" fill="${fill(p, 'pink', true)}"/>
      <path d="M 66 38 L 86 38 L 83 52 C 83 56 69 56 69 52 Z" fill="${fill(p, 'pink', true)}"/>
    </g>`;

  // the cord, coiled the way a cord coils when nobody has straightened it
  const cord = `<path d="M 26 56 q 10 9 0 15 q -10 7 0 14 q 9 6 2 11"
      fill="none" stroke="${HUE.pink}" stroke-opacity="0.44" stroke-width="3"
      stroke-linecap="round"/>`;

  const heart = `<path d="M 64 70 c 0 -7 11 -9 11 -1 c 0 -8 11 -6 11 1
      c 0 8 -11 14 -11 14 c 0 0 -11 -6 -11 -14 Z" fill="${fill(p, 'pink', true)}" opacity="0.8"/>`;

  return {
    shadow: `<ellipse cx="50" cy="90" rx="26" ry="4" fill="${fill(p, 'gold')}" opacity="0.28"/>`,
    body: [handset, heart],
    detail: [
      cord,
      // the paper with the number on it that you never actually need
      `<g>${dab(p, 22, 80, 9, 6, -10, 'cream')}</g>`,
    ],
  };
}

/* -------------------------------------------------------- sit-with-a-friend */
// One blanket round the pair of you, seen from behind. Nothing is said on
// this card and nothing needs to be: the whole thing is the sitting.

function sitWithAFriend(p) {
  // the blanket: one wash over both of them, hem scalloped where it hangs
  const blanket = `<path d="M 16 92 C 14 60 24 42 34 42 C 40 42 42 46 50 46
      C 58 46 60 42 66 42 C 76 42 86 60 84 92 Z" fill="${fill(p, 'purple')}"/>`;

  const heads = `<g>
      <circle cx="35" cy="33" r="11" fill="${fill(p, 'sepia', true)}" opacity="0.72"/>
      <circle cx="65" cy="31" r="11.5" fill="${fill(p, 'brown', true)}" opacity="0.9"/>
    </g>`;

  // their shoulders leaning in, under the blanket
  const lean = `<path d="M 44 92 C 43 66 47 56 50 56 C 53 56 57 66 56 92 Z"
      fill="${fill(p, 'purple')}" opacity="0.5"/>`;

  return {
    shadow: `<ellipse cx="50" cy="94" rx="36" ry="4.4" fill="${fill(p, 'purple')}" opacity="0.26"/>`,
    body: [heads, blanket, lean],
    detail: [
      // the weave, a few threads of a warmer colour through the wash
      `<g>${stroke(22, 70, 78, 68, 1.8, 'pink', 0.24)}${stroke(20, 80, 80, 78, 1.8, 'pink', 0.2)}</g>`,
      `<g>${dab(p, 50, 24, 4, 4, 0, 'gold')}</g>`,
    ],
  };
}

/* ----------------------------------------------------------------- say-yes */
// The paper plane, already out of your hand and climbing. The dotted line
// behind it is the part you cannot take back.

function sayYes(p) {
  const plane = `<g transform="rotate(-18 56 44)">
      <path d="M 26 52 L 88 26 L 58 60 Z" fill="${fill(p, 'cream')}"/>
      <path d="M 58 60 L 88 26 L 66 72 Z" fill="${fill(p, 'blue')}" opacity="0.62"/>
      <path d="M 26 52 L 58 60 L 50 66 Z" fill="${fill(p, 'paper')}"/>
    </g>`;

  // the flight path: dashes get eaten by the displacement, so these are
  // separate dabs rather than a dashed stroke
  const trail = [[14, 86, 4.2], [20, 79, 3.8], [27, 73, 3.4], [35, 69, 3], [43, 66, 2.6]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill(p, 'gold')}"
         opacity="0.5"/>`).join('');

  return {
    shadow: null,
    body: [`<g>${trail}</g>`, plane],
    detail: [
      `<g><circle cx="88" cy="18" r="3.2" fill="${fill(p, 'gold')}"/>
          <circle cx="78" cy="12" r="2.2" fill="${fill(p, 'gold')}"/></g>`,
      `<g>${stroke(30, 38, 36, 32, 1.8, 'blue', 0.3)}</g>`,
    ],
  };
}

/* -------------------------------------------------------- cook-for-the-floor */
// A pot far too big for one person, which is the point. Steam off it, the
// spoon left in, and a stack of bowls waiting beside it.

function cookForTheFloor(p) {
  const pot = `<path d="M 18 48 L 82 48 L 76 88 L 24 88 Z" fill="${fill(p, 'blue')}"/>`;
  const rim = `<g>
      <rect x="14" y="43" width="72" height="7" rx="3.5" fill="${fill(p, 'blue', true)}"/>
      <path d="M 14 46 q -8 0 -8 6 q 0 6 8 6" fill="none" stroke="${HUE.blue}"
            stroke-opacity="0.45" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M 86 46 q 8 0 8 6 q 0 6 -8 6" fill="none" stroke="${HUE.blue}"
            stroke-opacity="0.45" stroke-width="3.4" stroke-linecap="round"/>
    </g>`;

  const stew = `<ellipse cx="50" cy="47" rx="30" ry="5" fill="${fill(p, 'gold', true)}"/>`;

  const spoon = `<g transform="rotate(16 58 34)">
      <rect x="55" y="8" width="4.6" height="40" rx="2.3" fill="${fill(p, 'sepia')}"/>
      <ellipse cx="57.3" cy="9" rx="6" ry="4.4" fill="${fill(p, 'sepia')}"/>
    </g>`;

  const steam = `<g fill="none" stroke="${HUE.cream}" stroke-opacity="0.8" stroke-width="3.4"
       stroke-linecap="round">
      <path d="M 34 36 q 6 -7 0 -14 q -6 -7 0 -13"/>
      <path d="M 70 34 q 6 -6 0 -12 q -6 -6 0 -11"/>
    </g>`;

  return {
    shadow: `<ellipse cx="50" cy="90" rx="34" ry="4.4" fill="${fill(p, 'gold')}" opacity="0.32"/>`,
    body: [steam, `<g>${stew}${pot}</g>`, rim, spoon],
    detail: [
      // the bowls stacked ready, more than anyone needs
      `<g>${[78, 83, 88].map((y, i) => `<path d="M ${74 - i} ${y} q ${12 + i} 7 ${24 + i * 2} 0 Z"
          fill="${fill(p, 'cream')}" opacity="0.9"/>`).join('')}</g>`,
    ],
  };
}

/* ------------------------------------------------- homesick-on-a-sunday */
// Rain down the glass, and one lit window a long way off that is not yours.
// Nothing happens on this card, which is the honest version of the feeling.

function homesick(p) {
  const sky = `<rect x="18" y="12" width="64" height="72" rx="2" fill="${fill(p, 'blue')}"
      opacity="0.5"/>`;

  // the far off house: a square of warm light and the roof over it
  const house = `<g>
      <path d="M 40 54 L 52 45 L 64 54 Z" fill="${fill(p, 'sepia')}" opacity="0.5"/>
      <rect x="43" y="54" width="18" height="14" rx="1" fill="${fill(p, 'sepia')}" opacity="0.42"/>
      <rect x="48" y="58" width="8" height="7" rx="0.8" fill="${fill(p, 'gold', true)}"/>
    </g>`;

  const frame = `<g fill="${fill(p, 'sepia')}" opacity="0.72">
      <rect x="14" y="8" width="72" height="5" rx="2"/>
      <rect x="14" y="83" width="72" height="6" rx="2"/>
      <rect x="14" y="8" width="5" height="81" rx="2"/>
      <rect x="81" y="8" width="5" height="81" rx="2"/>
      <rect x="47" y="12" width="4" height="72"/>
    </g>`;

  const rain = `<g>${[24, 31, 38, 56, 63, 70, 77].map((x, i) =>
    stroke(x, 16 + (i % 3) * 9, x - 4, 30 + (i % 3) * 9, 1.7, 'blue', 0.34)).join('')}</g>`;

  const runs = `<g>${[28, 60, 73].map((x, i) =>
    `<path d="M ${x} ${20 + i * 6} q 2 14 -1 26 q -2 10 1 18" fill="none"
       stroke="${HUE.blue}" stroke-opacity="0.22" stroke-width="2.4"
       stroke-linecap="round"/>`).join('')}</g>`;

  return {
    shadow: null,
    body: [sky, house, frame],
    detail: [rain, runs],
  };
}

/* ------------------------------------------------------- watch-the-sunrise */
// The sun actually coming up, and three of you still out on the hill. Nobody
// planned this one; it is what is left when a night runs long enough.

function watchTheSunrise(p) {
  // The sun sits high and to the left, well clear of where anybody is sat.
  // Centred behind them it swallowed all three and read as one brown dome.
  const sun = `<circle cx="38" cy="40" r="17" fill="url(#${p}sun)"/>`;
  // Neither wash runs to the edge of the box. Run them off all four sides
  // and the drawing stops being a drawing and becomes a photograph somebody
  // pasted onto the card.
  const sky = `<path d="M 10 22 C 34 14 66 14 92 20 C 96 34 94 48 90 58
      C 60 52 36 52 10 58 C 6 46 6 32 10 22 Z" fill="${fill(p, 'pink')}" opacity="0.36"/>`;

  const hill = `<path d="M 8 64 C 28 56 42 60 54 62 C 70 64 82 60 94 56
      C 96 70 92 82 84 88 C 60 92 36 92 14 87 C 7 80 5 72 8 64 Z"
      fill="${fill(p, 'green')}" opacity="0.72"/>`;

  // three of you, sat, from behind: a head and a rounded back each, small
  // enough to be people on a hill rather than shapes in the way
  const sitter = (x, y, s, hue) => `<g>
      <path d="M ${n(x - 6 * s)} ${n(y + 11 * s)} C ${n(x - 6 * s)} ${n(y + 1 * s)}
        ${n(x + 6 * s)} ${n(y + 1 * s)} ${n(x + 6 * s)} ${n(y + 11 * s)} Z"
        fill="${fill(p, hue)}"/>
      <circle cx="${n(x)}" cy="${n(y - 2.5 * s)}" r="${n(4.2 * s)}" fill="${fill(p, hue, true)}"/>
    </g>`;

  const people = `<g>${sitter(24, 67, 0.95, 'purple')}${sitter(64, 69, 1.05, 'sepia')}
      ${sitter(79, 66, 0.9, 'brown')}</g>`;

  return {
    shadow: null,
    body: [sky, `<g>${sun}</g>`, hill, people],
    detail: [
      // the light lying along the top of the hill
      `<g>${stroke(12, 64, 44, 62, 2.2, 'gold', 0.42)}${stroke(56, 64, 90, 59, 2.2, 'gold', 0.42)}</g>`,
      `<g>${dab(p, 68, 26, 9, 3.2, -5, 'pink')}${dab(p, 26, 22, 10, 3.4, 4, 'pink')}</g>`,
    ],
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'winners-dilemma': winnersDilemma,
  'go-to-office-hours': officeHours,
  'paper-covered-in-notes': paperWithNotes,
  'explain-to-your-family': explainToFamily,
  'call-home': callHome,
  'sit-with-a-friend': sitWithAFriend,
  'say-yes': sayYes,
  'cook-for-the-floor': cookForTheFloor,
  'homesick-on-a-sunday': homesick,
  'watch-the-sunrise': watchTheSunrise,
};
