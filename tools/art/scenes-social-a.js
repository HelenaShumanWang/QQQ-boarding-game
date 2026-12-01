/**
 * 3Q card art — the "social A" batch: the cards about other people. Painted
 * in the ragged watercolour technique, same hand as scenes-reference.js: a
 * handful of pale washes, nothing outlined, nothing black, bare paper left as
 * a hole cut in a wash rather than painted on top, and one object per card so
 * the thing still reads in a player's hand at thumbnail size.
 *
 *   friends-performance  the stage: curtains drawn back, one lit figure
 *   friends-workshop     the flip chart your friend is teaching off
 *   dinner-on-the-row    a plate laid with cutlery, another across the table
 *   make-a-new-friend    two speech bubbles overlapping
 *   marriage-pact        two rings, one through the other
 *   board-game-night     the board, a die and a meeple stood on it
 */

import { fill, HUE, scallops } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

const n = (v) => Number(v).toFixed(2);

// a hole cut in a wash so the paper shows through, the way the fore-edge does
// on the reference books: used with fill-rule="evenodd"
function hole(cx, cy, r) {
  return ` M ${n(cx - r)} ${n(cy)} a ${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0`
    + ` a ${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0 Z`;
}

// a ring of wash with bare paper inside it. The band is never let below about
// 5 units: thinner than that and the displacement bites straight through.
function donut(cx, cy, rOut, rIn) {
  return `M ${n(cx - rOut)} ${n(cy)} a ${n(rOut)} ${n(rOut)} 0 1 0 ${n(rOut * 2)} 0`
    + ` a ${n(rOut)} ${n(rOut)} 0 1 0 ${n(-rOut * 2)} 0 Z`
    + hole(cx, cy, rIn);
}

// a limb: one fat dab of the same pigment, laid at an angle off the body
function limb(p, cx, cy, rx, ry, rot, hue) {
  return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"`
    + ` transform="rotate(${rot} ${n(cx)} ${n(cy)})" fill="${fill(p, hue)}"/>`;
}

// a blot of wet colour
function dab(p, cx, cy, rx, ry, rot, hue) {
  return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"`
    + ` transform="rotate(${rot} ${n(cx)} ${n(cy)})" fill="${fill(p, hue, true)}"/>`;
}

// a glint: four short points off a centre, fat enough to survive the nibble
function star(p, cx, cy, r, hue = 'gold') {
  const w = r * 0.3;
  return `<path d="M ${n(cx)} ${n(cy - r)} L ${n(cx + w)} ${n(cy - w)} L ${n(cx + r)} ${n(cy)}`
    + ` L ${n(cx + w)} ${n(cy + w)} L ${n(cx)} ${n(cy + r)} L ${n(cx - w)} ${n(cy + w)}`
    + ` L ${n(cx - r)} ${n(cy)} L ${n(cx - w)} ${n(cy - w)} Z" fill="${fill(p, hue)}"/>`;
}

// a line of type: a warm pale bar, never a drawn letter
function bar(p, x, y, w, h = 2.4) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`
    + ` rx="${n(h / 2)}" fill="${fill(p, 'sepia')}"/>`;
}

/* ------------------------------------------------- friends-performance */
// A stage: the valance and the two drapes pinned back, a wash of lamplight
// coming down through them and your friend stood in the middle of it.

function friendsPerformance(p) {
  // No beam: a wedge of light drawn as a wedge turns into a tent at thumbnail
  // size. The lamp is a soft round glow behind your friend instead, and the
  // boards are a band of warm wash running off both sides of the card.
  const lamp = `<ellipse cx="50" cy="52" rx="36" ry="38" fill="url(#${p}lamp)"/>`;
  const boards = `<path d="M -4 82 L 104 79 L 104 104 L -4 104 Z"
                    fill="${fill(p, 'gold')}" opacity="0.6"/>`;

  const valance = `M 0 0 L 100 0 L 100 13` + scallops(100, 0, 7, 4.4) + ` Z`;

  const drapes = `<g>
      <path d="M 0 5 L 23 5 C 21 26 27 46 18 62
               C 13 73 8 67 0 74 Z" fill="${fill(p, 'pink')}"/>
      <path d="M 100 5 L 77 5 C 79 26 73 46 82 62
               C 87 73 92 67 100 74 Z" fill="${fill(p, 'pink')}"/>
    </g>`;

  // the performer: head, a body that flares to the boards, both arms out
  const figure = `<g>
      ${limb(p, 34.5, 56, 10.6, 4, -28, 'purple')}
      ${limb(p, 65.5, 56, 10.6, 4, 28, 'purple')}
      <path d="M 38 86 C 37 68 42.2 51 50 51
               C 57.8 51 63 68 62 86 Z" fill="${fill(p, 'purple')}"/>
      <circle cx="50" cy="40" r="8.6" fill="${fill(p, 'purple', true)}"/>
    </g>`;

  const body = [
    `<g>${lamp}${boards}</g>`,
    figure,
    `<g><path d="${valance}" fill="${fill(p, 'pink')}"/>${drapes}</g>`,
  ];

  // the folds hanging in the two drapes, and the lamps either side of the arch
  const fold = (x, lean) => `<path d="M ${n(x)} 14 C ${n(x + lean)} 30 ${n(x + lean)} 44 ${n(x + lean * 1.6)} 56"
      fill="none" stroke="${HUE.pink}" stroke-opacity="0.34" stroke-width="2.6"
      stroke-linecap="round"/>`;

  const detail = [
    `<g>${fold(7, 1.6)}${fold(15.5, 2.4)}${fold(93, -1.6)}${fold(84.5, -2.4)}</g>`,
    `<g>${dab(p, 10, 23, 2.8, 2.8, 0, 'gold')}${dab(p, 90, 23, 2.8, 2.8, 0, 'gold')}</g>`,
  ];

  return {
    body, detail, shadow: null,
    // the lamplight: strongest where your friend is stood and gone to nothing
    // before it reaches the drapes
    extraDefs: `<radialGradient id="${p}lamp" cx="0.5" cy="0.44" r="0.56">
        <stop offset="0" stop-color="#f4dca8" stop-opacity="0.82"/>
        <stop offset="0.5" stop-color="${HUE.gold}" stop-opacity="0.4"/>
        <stop offset="1" stop-color="${HUE.gold}" stop-opacity="0"/>
      </radialGradient>`,
  };
}

/* ----------------------------------------------------- friends-workshop */
// The flip chart your friend is running the thing off: a pad of paper clipped
// to an easel, one mark swept across it and two lines under it.

function friendsWorkshop(p) {
  const leg = (x0, x1, x2, x3, y0, y1) =>
    `<path d="M ${n(x0)} ${n(y0)} L ${n(x1)} ${n(y0)} L ${n(x3)} ${n(y1)}`
    + ` L ${n(x2)} ${n(y1)} Z" fill="${fill(p, 'gold')}"/>`;

  // the easel is pale wood, not a grey armature: gold kept off full strength
  const easel = `<g>
      ${leg(29, 33.4, 20.5, 25.5, 50, 93)}
      ${leg(67, 71.4, 75, 80, 50, 93)}
      ${leg(52, 56, 57.5, 61.5, 50, 92)}
      <path d="M 24.5 77 L 76 77 L 76 81.6 L 24.5 81.6 Z" fill="${fill(p, 'gold')}"/>
    </g>`;

  const body = [
    easel,
    // the pad, hung a little off square the way paper always is
    `<g transform="rotate(-2 49 37)">
       <rect x="15" y="12" width="68" height="50" rx="2" fill="${fill(p, 'paper')}"/>
     </g>`,
    `<g transform="rotate(-2 49 37)">
       <rect x="12" y="7" width="74" height="7.6" rx="2.2" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  const detail = [
    // the mark being made: one sweep up the page with a head on the end of it
    `<g transform="rotate(-2 49 37)">
       <path d="M 26 47 C 36 45 43 38 48.5 30 C 51 26.4 54.6 23.6 58.5 22"
             fill="none" stroke="${HUE.green}" stroke-opacity="0.56"
             stroke-width="4.2" stroke-linecap="round"/>
       <path d="M 57 13.6 L 73 20.4 L 58.5 28.6 Z" fill="${fill(p, 'green')}"/>
     </g>`,
    `<g transform="rotate(-2 49 37)" opacity="0.8">
       ${bar(p, 24, 52, 26)}${bar(p, 24, 57, 17)}
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="93" rx="34" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.38"/>`,
  };
}

/* ------------------------------------------------------ dinner-on-the-row */
// Your place laid: the plate with its rim, something good in the middle of
// it, the fork and the knife either side and somebody else's plate across the
// table, cut off by the top of the card.

function dinnerOnTheRow(p) {
  const fork = `<g transform="rotate(-3 15 54)">
      <path fill-rule="evenodd" d="M 10.2 25 C 10.2 21.8 19.8 21.8 19.8 25
               L 19.3 40 C 19.3 44 16.9 45.4 16.9 48 L 16.9 84
               C 16.9 86.4 13.1 86.4 13.1 84 L 13.1 48
               C 13.1 45.4 10.7 44 10.7 40 Z
               M 13.8 25.5 L 16.2 25.5 L 16 37.5 L 14 37.5 Z"
            fill="${fill(p, 'sepia')}"/>
    </g>`;

  const knife = `<g transform="rotate(3 85 54)">
      <path d="M 81 26 C 81 22.6 89 22.6 89 26 L 89 48 C 89 50.4 87.6 51 87.6 53.4
               L 87.6 84 C 87.6 86.4 83.4 86.4 83.4 84 L 83.4 53.4
               C 83.4 51 81 50.4 81 48 Z" fill="${fill(p, 'sepia')}"/>
    </g>`;

  const body = [
    // the glass set above the knife, the way a place is laid
    `<g><path d="M 61.5 9 L 79.5 9 L 77 35 L 64 35 Z" fill="${fill(p, 'blue')}"/>
        <ellipse cx="70.5" cy="9.5" rx="9" ry="2.6" fill="${fill(p, 'cream')}"/></g>`,
    `<circle cx="50" cy="57" r="29" fill="${fill(p, 'cream', true)}"/>`,
    // the rim: a second pass of wash round the edge, bare china inside it
    `<path fill-rule="evenodd" d="${donut(50, 57, 29, 23.5)}" fill="${fill(p, 'gold')}"/>`,
  ];

  const detail = [
    // the food, let to run into itself rather than sat apart in three eggs
    `<g>${dab(p, 43, 52, 10, 7.2, -16, 'green')}
        ${dab(p, 57, 55, 9.4, 7, 12, 'pink')}
        ${dab(p, 48, 64, 9.6, 6.6, 8, 'gold')}
        ${dab(p, 59, 65, 6.4, 5, -14, 'green')}</g>`,
    `<g>${fork}${knife}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="51" cy="86" rx="33" ry="4.6"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------- make-a-new-friend */
// Two speech bubbles, one each, overlapping where the two of you are getting
// on. The overlap is left to the pigment: two washes crossing go darker on
// their own, and that darker patch is the whole point of the drawing.

function makeANewFriend(p) {
  const bubbleA = `<g transform="rotate(-3 34 36)">
      <rect x="7" y="14" width="56" height="40" rx="14" fill="${fill(p, 'blue')}"/>
      <path d="M 20 49 L 33 49 L 14 69 Z" fill="${fill(p, 'blue')}"/>
    </g>`;

  const bubbleB = `<g transform="rotate(4 68 62)">
      <rect x="44" y="45" width="49" height="35" rx="12.5" fill="${fill(p, 'pink')}"/>
      <path d="M 71 74 L 82 74 L 85 89 Z" fill="${fill(p, 'pink')}"/>
    </g>`;

  const body = [bubbleA, bubbleB];

  const detail = [
    `<g transform="rotate(-3 34 36)" opacity="0.8">
       <circle cx="21" cy="34" r="2.5" fill="${fill(p, 'sepia')}"/>
       <circle cx="31" cy="34" r="2.5" fill="${fill(p, 'sepia')}"/>
       <circle cx="41" cy="34" r="2.5" fill="${fill(p, 'sepia')}"/>
     </g>`,
    `<g transform="rotate(4 68 62)" opacity="0.8">
       <circle cx="59" cy="63" r="2.5" fill="${fill(p, 'sepia')}"/>
       <circle cx="68.5" cy="63" r="2.5" fill="${fill(p, 'sepia')}"/>
       <circle cx="78" cy="63" r="2.5" fill="${fill(p, 'sepia')}"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: null,
  };
}

/* ------------------------------------------------------------ marriage-pact */
// The two rings, one passed through the other. The band is kept fat so the
// paper inside each one stays a clean hole and not a smudge.

function marriagePact(p) {
  const A = [38, 44], AO = 26, AI = 18;
  const B = [63, 61], BO = 23, BI = 15.5;

  const body = [
    `<path fill-rule="evenodd" d="${donut(A[0], A[1], AO, AI)}" fill="${fill(p, 'gold')}"/>`,
    `<path fill-rule="evenodd" d="${donut(B[0], B[1], BO, BI)}" fill="${fill(p, 'pink')}"/>`,
    // the gold band coming back over the pink one, so they are through each
    // other and not just laid one on the other
    `<g clip-path="url(#${p}weave)">
       <path fill-rule="evenodd" d="${donut(A[0], A[1], AO, AI)}" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  const detail = [
    `<g>${star(p, 79, 19, 6.4)}${star(p, 89, 29, 4.2)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="51" cy="90" rx="31" ry="4"
               fill="${fill(p, 'pink')}" opacity="0.32"/>`,
    extraDefs: `<clipPath id="${p}weave"><rect x="45" y="55" width="24" height="28"/></clipPath>`,
  };
}

/* ---------------------------------------------------------- board-game-night */
// The board out on the table with its squares, a die just thrown and one
// meeple stood where it landed.

function boardGameNight(p) {
  const bx = 24, by = 48, bw = 64, bh = 44;
  const cols = 4, rows = 3;
  const cw = bw / cols, ch = bh / rows;
  let checks = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // the near corner left pale, so the meeple has somewhere to stand
      if ((r + c) % 2 === 0) continue;
      checks += `<rect x="${n(bx + c * cw + 1.1)}" y="${n(by + r * ch + 1.1)}"`
        + ` width="${n(cw - 2.2)}" height="${n(ch - 2.2)}" rx="1"`
        + ` fill="${fill(p, 'green')}"/>`;
    }
  }

  const pips = [[-6.6, -6.6], [6.6, -6.6], [0, 0], [-6.6, 6.6], [6.6, 6.6]]
    .map(([dx, dy]) => `<circle cx="${n(64 + dx)}" cy="${n(35 + dy)}" r="2.6"`
      + ` fill="${fill(p, 'sepia')}"/>`).join('');

  // the meeple: a bell of a body with two dabs for arms and a round head,
  // stood in front of the near edge of the board
  const mx = 19, foot = 92, k = 1.58;
  const meeple = `<g>
      ${limb(p, mx - 8.6 * k, foot - 12 * k, 5.4 * k, 3.1 * k, -28, 'purple')}
      ${limb(p, mx + 8.6 * k, foot - 12 * k, 5.4 * k, 3.1 * k, 28, 'purple')}
      <path d="M ${n(mx - 9.4 * k)} ${n(foot)}
               C ${n(mx - 9.4 * k)} ${n(foot - 12 * k)} ${n(mx - 5.4 * k)} ${n(foot - 14.6 * k)} ${n(mx - 3.6 * k)} ${n(foot - 17.4 * k)}
               L ${n(mx + 3.6 * k)} ${n(foot - 17.4 * k)}
               C ${n(mx + 5.4 * k)} ${n(foot - 14.6 * k)} ${n(mx + 9.4 * k)} ${n(foot - 12 * k)} ${n(mx + 9.4 * k)} ${n(foot)} Z"
            fill="${fill(p, 'purple')}"/>
      <circle cx="${n(mx)}" cy="${n(foot - 22.4 * k)}" r="${n(5.6 * k)}"
              fill="${fill(p, 'purple', true)}"/>
    </g>`;

  const body = [
    `<g transform="rotate(-5 56 70)">
       <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${fill(p, 'paper')}"/>
     </g>`,
    `<g transform="rotate(-5 56 70)">${checks}</g>`,
    `<g transform="rotate(13 64 35)">
       <rect x="51" y="22" width="26" height="26" rx="4" fill="${fill(p, 'cream')}"/>
     </g>`,
    meeple,
  ];

  const detail = [
    `<g transform="rotate(13 64 35)" opacity="0.86">${pips}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="54" cy="95" rx="38" ry="4.4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'friends-performance': friendsPerformance,
  'friends-workshop': friendsWorkshop,
  'dinner-on-the-row': dinnerOnTheRow,
  'make-a-new-friend': makeANewFriend,
  'marriage-pact': marriagePact,
  'board-game-night': boardGameNight,
};
