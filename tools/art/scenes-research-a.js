/**
 * 3Q card art — the "research A" batch: the cards about getting the work done.
 * Painted in the ragged watercolour technique, same hand as
 * scenes-reference.js: a handful of pale washes, nothing outlined, nothing
 * black, bare paper left as a hole cut in a wash rather than painted on top,
 * and one object per card so it still reads in a player's hand.
 *
 *   breakthrough                 the flask finally runs clear and boils over
 *   solve-a-problem              the last piece of the puzzle, going in
 *   go-to-a-conference           the badge on its lanyard
 *   study-study-study            the desk lamp, still on, over the same page
 *   spend-5-hours-in-the-library a shelf of books and the clock above it
 *   hackathon                    the wall of notes a weekend gets built on
 *   read-a-book-on-your-topic    the book stood open, boards back, half read
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

// a line of type: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.2) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${(h / 2).toFixed(2)}"`
    + ` fill="${fill(p, 'sepia')}"/>`;
}

// a four-pointed sparkle, fat at the waist so the displacement leaves it be
function spark(cx, cy, r, hue = 'gold') {
  const w = r * 0.3;
  return `<path d="M ${cx} ${(cy - r).toFixed(2)}`
    + ` Q ${(cx + w).toFixed(2)} ${(cy - w).toFixed(2)} ${(cx + r).toFixed(2)} ${cy}`
    + ` Q ${(cx + w).toFixed(2)} ${(cy + w).toFixed(2)} ${cx} ${(cy + r).toFixed(2)}`
    + ` Q ${(cx - w).toFixed(2)} ${(cy + w).toFixed(2)} ${(cx - r).toFixed(2)} ${cy}`
    + ` Q ${(cx - w).toFixed(2)} ${(cy - w).toFixed(2)} ${cx} ${(cy - r).toFixed(2)} Z"`
    + ` fill="${HUE[hue]}" fill-opacity="0.55"/>`;
}

// one jigsaw piece, walked clockwise from its top left corner.
// sides: 0 flat, 1 a tab pushed out, -1 a blank bitten in. The knobs are kept
// about a third of the edge across, because a dainty one is eaten whole by
// the displacement and gone at thumbnail size.
function jigsaw(x, y, s, sides = {}) {
  const c = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const d = [sides.t || 0, sides.r || 0, sides.b || 0, sides.l || 0];
  let path = `M ${x} ${y}`;
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    const ux = (b[0] - a[0]) / s, uy = (b[1] - a[1]) / s;
    const nx = -uy, ny = ux;              // inward, for a clockwise walk
    const h = -d[i] * s;                  // so +1 pushes the knob outward
    const P = (t, o) => `${(a[0] + ux * s * t + nx * o).toFixed(2)} `
      + `${(a[1] + uy * s * t + ny * o).toFixed(2)}`;
    if (!d[i]) { path += ` L ${P(1, 0)}`; continue; }
    path += ` L ${P(0.37, 0)}`
      + ` C ${P(0.26, 0.15 * h)} ${P(0.28, 0.31 * h)} ${P(0.5, 0.31 * h)}`
      + ` C ${P(0.72, 0.31 * h)} ${P(0.74, 0.15 * h)} ${P(0.63, 0)}`
      + ` L ${P(1, 0)}`;
  }
  return path + ' Z';
}

// a book stood on a shelf: spine to us, a band of its own pigment at head and
// tail the way a cloth binding has
function spine(p, x, w, h, hue, lean = 0) {
  const y = 76 - h;
  const g = lean ? `rotate(${lean} ${(x + w).toFixed(1)} 76)` : '';
  return `<g transform="${g}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="${fill(p, hue)}"/>
    </g>`;
}

/* ------------------------------------------------------------ breakthrough */
// six weeks of nothing and then, at eleven at night, it runs clear and climbs
// the neck of the flask

function breakthrough(p) {
  const glass = `M 42.5 13 L 57.5 13 L 57.5 37 L 82.5 78
    C 83 84 79.5 88 73 88 L 27 88 C 20.5 88 17 84 17.5 78 L 42.5 37 Z`;
  const brew = `M 33.5 60 L 20.5 81.5 C 20.5 84.5 23 85.8 27.5 85.8
    L 72.5 85.8 C 77 85.8 79.5 84.5 79.5 81.5 L 66.5 60
    C 58 63 42 63 33.5 60 Z`;

  const body = [
    // the light coming off it, laid down first so everything sits in it
    `<circle cx="50" cy="58" r="42" fill="url(#${p}sun)" opacity="0.15"/>`,
    `<path d="${glass}" fill="${fill(p, 'cream')}"/>`,
    `<path d="${brew}" fill="${fill(p, 'green')}"/>`,
    // the lip
    `<rect x="40.5" y="11" width="19" height="5.5" rx="2.4" fill="${fill(p, 'gold')}"/>`,
  ];

  const detail = [
    // it boils over: the bubbles climb the neck and go on climbing
    `<g opacity="0.85">
       <circle cx="46" cy="52" r="3.4" fill="${fill(p, 'cream')}"/>
       <circle cx="57" cy="46" r="2.8" fill="${fill(p, 'cream')}"/>
       <circle cx="49.5" cy="33" r="3.1" fill="${fill(p, 'cream')}"/>
       <circle cx="52" cy="22" r="2.6" fill="${fill(p, 'cream')}"/>
       <circle cx="47" cy="12" r="2.4" fill="${fill(p, 'green')}"/>
       <circle cx="59" cy="6" r="3.8" fill="${fill(p, 'green')}"/>
       <circle cx="69" cy="12" r="2.8" fill="${fill(p, 'green')}"/>
     </g>`,
    `<g>${spark(81, 34, 7.5)}${spark(19, 29, 5.6)}${spark(76, 4, 4.2, 'pink')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="90" rx="33" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* --------------------------------------------------------- solve-a-problem */
// three days stuck, and then the piece turns the right way round

function solveAProblem(p) {
  const base = jigsaw(6, 34, 44, { r: 1 });
  const loose = jigsaw(0, 0, 38, { l: -1 });

  const body = [
    `<path d="${base}" fill="${fill(p, 'blue')}"/>`,
    // the last piece, still in the air and not quite square to the hole
    `<g transform="translate(52 10) rotate(12 19 19)">
       <path d="${loose}" fill="${fill(p, 'pink')}"/>
     </g>`,
  ];

  const detail = [
    `<g>${spark(13, 20, 5.4, 'pink')}${spark(92, 46, 4.6)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="42" cy="84" rx="34" ry="4.4"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------- go-to-a-conference */
// your name, a lanyard, and a room full of people who read the same papers

function goToAConference(p) {
  // the card, with the slot cut out of the head band rather than painted in
  const band = `M 23 38 h 54 v 12 h -54 Z`
    + ` M 44.5 41.8 h 11 v 4.2 h -11 Z`;

  const body = [
    `<g>
       <path d="M 26 1 L 33.5 1 L 51.5 31 L 46 34 Z" fill="${fill(p, 'blue')}"/>
       <path d="M 74 1 L 66.5 1 L 48.5 31 L 54 34 Z" fill="${fill(p, 'blue')}"/>
     </g>`,
    `<rect x="45" y="29" width="10" height="13" rx="2" fill="${fill(p, 'gold')}"/>`,
    `<rect x="23" y="38" width="54" height="47" rx="2.5" fill="${fill(p, 'cream')}"/>`,
    `<path fill-rule="evenodd" d="${band}" fill="${fill(p, 'purple')}"/>`,
  ];

  const detail = [
    `<circle cx="36" cy="62" r="8.2" fill="${fill(p, 'green')}"/>`,
    `<g opacity="0.62">
       ${line(p, 48, 56, 23, 3.4)}
       ${line(p, 48, 63, 19, 2.6)}
       ${line(p, 48, 69, 22, 2.6)}
       ${line(p, 28, 76, 44, 2.6)}
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="88" rx="30" ry="3.8"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* -------------------------------------------------------- study-study-study */
// the same lamp, the same page, the fourth night of it

function study(p) {
  const head = `translate(42 34) rotate(25)`;

  const body = [
    // the page it is all falling on
    `<path d="M 5 72 L 39 68 L 43 85 L 9 89 Z" fill="${fill(p, 'cream')}"/>`,
    // the light, pooled on the page rather than drawn as a beam: a beam gets
    // a pigment rim like everything else and turns into a board
    `<ellipse cx="25" cy="79" rx="25" ry="11" transform="rotate(-7 25 79)"
             fill="${HUE.gold}" fill-opacity="0.17"/>`,
    `<ellipse cx="66" cy="86" rx="17" ry="4.8" fill="${fill(p, 'gold')}"/>`,
    // the shade
    `<g transform="${head}">
       <path d="M -6.5 -1 L 6.5 -1 L 19.5 22 Q 0 26.5 -19.5 22 Z"
             fill="${fill(p, 'pink')}"/>
     </g>`,
  ];

  const detail = [
    `<path d="M 66 84 C 66 60 62 44 45.5 36.5" fill="none"
           stroke="${HUE.sepia}" stroke-opacity="0.5" stroke-width="3.6"
           stroke-linecap="round"/>`,
    `<g opacity="0.5">
       <g transform="rotate(-6 24 78)">
         ${line(p, 10, 73, 24, 2.4)}
         ${line(p, 10, 78, 20, 2.1)}
         ${line(p, 10, 82.5, 23, 2.1)}
       </g>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="52" cy="90" rx="36" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.34"/>`,
  };
}

/* --------------------------------------------- spend-5-hours-in-the-library */
// one shelf, and the clock on the wall above it that you keep looking at

function library(p) {
  const C = [76, 24], R = 16.5;

  const body = [
    `<g>
       <circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="${fill(p, 'gold')}"/>
       <circle cx="${C[0]}" cy="${C[1]}" r="${R - 4.6}" fill="${fill(p, 'cream')}"/>
     </g>`,
    `<g>
       ${spine(p, 10, 11, 33, 'green')}
       ${spine(p, 22, 8.5, 41, 'purple')}
       ${spine(p, 31.5, 11.5, 29, 'pink')}
       ${spine(p, 44, 8, 37, 'blue')}
       ${spine(p, 53, 10.5, 32, 'gold')}
     </g>`,
    // the one that has given up and leant on the rest
    spine(p, 65, 10, 31, 'purple', -21),
    `<path d="M 5 76 L 95 76 L 92.5 84 L 7.5 84 Z" fill="${fill(p, 'gold')}"/>`,
  ];

  const detail = [
    // five o'clock, and you got here before lunch
    `<g>
       <path d="M ${C[0] - 1.8} ${C[1] - 1.8} L ${C[0] + 1.4} ${C[1] - 2.6}
                L ${C[0] + 6.6} ${C[1] + 6.2} L ${C[0] + 2.4} ${C[1] + 8} Z"
             fill="${HUE.sepia}" fill-opacity="0.66"/>
       <path d="M ${C[0] - 1.6} ${C[1] + 1.4} L ${C[0] + 1.6} ${C[1] + 1.4}
                L ${C[0] + 1.4} ${C[1] - 10} L ${C[0] - 1.4} ${C[1] - 10} Z"
             fill="${HUE.sepia}" fill-opacity="0.66"/>
       <circle cx="${C[0]}" cy="${C[1]}" r="2" fill="${HUE.sepia}" fill-opacity="0.7"/>
     </g>`,
    // the bands on the bindings
    `<g opacity="0.45">
       <rect x="22.5" y="43" width="7.5" height="2.6" rx="1.3" fill="${HUE.gold}"/>
       <rect x="44.5" y="48" width="7" height="2.4" rx="1.2" fill="${HUE.gold}"/>
       <rect x="10.5" y="52" width="10" height="2.6" rx="1.3" fill="${HUE.sepia}"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="86" rx="40" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.38"/>`,
  };
}

/* ---------------------------------------------------------------- hackathon */
// thirty-six hours: the wall the weekend gets built on

function hackathon(p) {
  const notes = [
    [24, 33, 'gold', -9, 2, 1.08],
    [46, 27, 'pink', 6, 1, 0.92],
    [70, 32, 'green', -4, 2, 1.0],
    [21, 58, 'blue', 7, 1, 0.95],
    [41, 55, 'purple', -7, 2, 1.1],
    [66, 59, 'pink', 11, 1, 1.0],
  ];
  const w = 21, h = 19;

  const note = ([x, y, hue, rot, , k = 1]) =>
    `<g transform="rotate(${rot} ${x} ${y})">
       <rect x="${(x - (w * k) / 2).toFixed(2)}" y="${(y - (h * k) / 2).toFixed(2)}"
             width="${(w * k).toFixed(2)}" height="${(h * k).toFixed(2)}" rx="1"
             fill="${fill(p, hue, true)}"/>
     </g>`;

  const scrawl = ([x, y, , rot, n]) => {
    if (!n) return '';
    const bars = [line(p, x - 6.5, y - 3.6, 13, 2.3)]
      .concat(n > 1 ? [line(p, x - 6.5, y + 1.2, 9, 2.1)] : []);
    return `<g transform="rotate(${rot} ${x} ${y})" opacity="0.5">${bars.join('')}</g>`;
  };

  const body = [
    // the board: a cream wash on cream paper, which shows only as the pigment
    // pooled round its edge
    `<rect x="6" y="14" width="88" height="66" rx="2" fill="${fill(p, 'cream')}"/>`,
    `<g>${notes.slice(0, 3).map(note).join('')}</g>`,
    `<g>${notes.slice(3).map(note).join('')}</g>`,
    `<rect x="4" y="80" width="92" height="5.5" rx="2.6" fill="${fill(p, 'gold')}"/>`,
  ];

  const detail = [
    `<g>${notes.slice(0, 3).map(scrawl).join('')}</g>`,
    `<g>${notes.slice(3).map(scrawl).join('')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="88" rx="38" ry="3.4"
               fill="${fill(p, 'gold')}" opacity="0.34"/>`,
  };
}

/* ------------------------------------------------ read-a-book-on-your-topic */
// stood open on the desk with its covers back, the boards showing round the
// paper the way the reference books show their fore-edge

function readABook(p) {
  // side = -1 left, +1 right. Both halves close on the spine at x = 50, so no
  // wash is laid twice and the middle stays clean.
  const page = (side) => {
    const x = (v) => (50 + side * v).toFixed(2);
    return `M 50 38 C ${x(13)} 27 ${x(28)} 23 ${x(41)} 25`
      + ` L ${x(39)} 59 C ${x(26)} 58 ${x(10)} 64 50 72 Z`;
  };
  const board = (side) => {
    const x = (v) => (50 + side * v).toFixed(2);
    return `M 50 43 C ${x(14)} 31 ${x(30)} 27 ${x(45)} 29`
      + ` L ${x(43)} 67 C ${x(28)} 66 ${x(11)} 72 50 80 Z`;
  };
  // one leaf part turned, so it is a book of many pages and not two boards
  const leaf = `M 50 38 C 62 29 74 26 84 27 L 83 54 C 72 54 59 60 50 70 Z`;

  const type = (side) => {
    const c = 50 + side * 20;
    const w = side < 0 ? [25, 27, 19] : [24, 26, 21];
    return `<g transform="rotate(${side * 14} ${c} 45)" opacity="0.55">
        ${line(p, c - 13, 37.5, w[0], 2.6)}
        ${line(p, c - 13, 43.5, w[1], 2.4)}
        ${line(p, c - 13, 49.5, w[2], 2.4)}
      </g>`;
  };

  const body = [
    `<g><path d="${board(-1)}" fill="${fill(p, 'blue')}"/>
        <path d="${board(1)}" fill="${fill(p, 'blue')}"/></g>`,
    // one wash of cream on the paper; laid twice it goes grey and stops
    // looking like paper
    `<g><path d="${page(-1)}" fill="${fill(p, 'cream')}"/>
        <path d="${page(1)}" fill="${fill(p, 'cream')}"/></g>`,
    `<path d="${leaf}" fill="${fill(p, 'cream')}" opacity="0.45"/>`,
  ];

  const detail = [type(-1), type(1)];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="82" rx="38" ry="4.4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'breakthrough': breakthrough,
  'solve-a-problem': solveAProblem,
  'go-to-a-conference': goToAConference,
  'study-study-study': study,
  'spend-5-hours-in-the-library': library,
  'hackathon': hackathon,
  'read-a-book-on-your-topic': readABook,
};
