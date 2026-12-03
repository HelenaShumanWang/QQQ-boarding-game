/**
 * 3Q card art — the "social A" batch: the cards about other people. Painted
 * in the ragged watercolour technique, same hand as scenes-reference.js: a
 * handful of pale washes, nothing outlined, nothing black, bare paper left as
 * a hole cut in a wash rather than painted on top, and one object per card so
 * the thing still reads in a player's hand at thumbnail size.
 *
 *   friends-performance  the stage: curtains drawn back, one lit figure
 *   friends-workshop     the scissors, and the paper already in pieces
 *   dinner-on-the-row    a plate laid with cutlery, another across the table
 *   make-a-new-friend    the friendship bracelet, braided and knotted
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
// You are not the one teaching: you are the one making. The scissors, open
// over the table, with the paper already in pieces under them.

function friendsWorkshop(p) {
  const P = [50, 47];                                   // the pivot

  // a tapered bar: fat where it leaves the pivot, dry at the far end
  const taper = (a, b, w0, w1) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const ux = -dy / L, uy = dx / L;
    return `M ${n(a[0] + ux * w0)} ${n(a[1] + uy * w0)} L ${n(b[0] + ux * w1)} ${n(b[1] + uy * w1)}`
      + ` L ${n(b[0] - ux * w1)} ${n(b[1] - uy * w1)} L ${n(a[0] - ux * w0)} ${n(a[1] - uy * w0)} Z`;
  };

  // the two halves cross at the pivot: each blade carries on into the handle
  // on the other side, which is the whole shape of a pair of scissors
  const blades = `<g fill="${fill(p, 'blue')}">
      <path d="${taper(P, [24, 8], 4.8, 1.6)}"/>
      <path d="${taper(P, [71, 12], 4.8, 1.6)}"/>
    </g>`;

  const LA = [31, 79], LB = [69, 76];
  const handles = `<g fill="${fill(p, 'pink')}">
      <path d="${taper(P, LB, 4.2, 3.4)}"/>
      <path d="${taper(P, LA, 4.2, 3.4)}"/>
      <path fill-rule="evenodd" d="${donut(LA[0], LA[1], 11.6, 6.3)}"/>
      <path fill-rule="evenodd" d="${donut(LB[0], LB[1], 11, 6)}"/>
    </g>`;

  // what has already been cut out, dropped either side: offcuts, with the
  // crooked edge the scissors left down one side of each
  const scraps = `<g>
      <path d="M 5 46 L 19 42.5 L 22 60 L 8.5 63.5 L 11 59 L 7 54.5 L 10.5 50 Z"
            fill="${fill(p, 'green')}"/>
      <path d="M 95 47 L 92 64 L 78 60 L 81 55.5 L 77.5 51 L 81.5 47.5 Z"
            fill="${fill(p, 'pink')}"/>
    </g>`;

  const body = [scraps, blades, handles];

  const detail = [
    `<circle cx="${n(P[0])}" cy="${n(P[1])}" r="3.4" fill="${fill(p, 'gold')}"/>`,
    `<g>${star(p, 26, 11, 5)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="90" rx="33" ry="4"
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
// The bracelet you made them: one band with two threads braided through each
// other the whole way round, knotted at the bottom and the ends left to hang.
// Two people turning into one thing, and nothing like a conversation.

function makeANewFriend(p) {
  const C = [49, 42], RX = 33, RY = 25, K = 0.60;   // K: where the inner edge sits
  const pt = (f, a) => `${n(C[0] + RX * f * Math.cos(a))} ${n(C[1] + RY * f * Math.sin(a))}`;
  const ell = (f) => ` M ${n(C[0] - RX * f)} ${n(C[1])}`
    + ` a ${n(RX * f)} ${n(RY * f)} 0 1 0 ${n(RX * f * 2)} 0`
    + ` a ${n(RX * f)} ${n(RY * f)} 0 1 0 ${n(-RX * f * 2)} 0 Z`;

  // the weave: each stitch laid across the band on the slant, so the loop
  // reads as braided thread and not as a ring
  const seg = 12, step = (Math.PI * 2) / seg, skew = step * 0.55;
  const hues = ['pink', 'gold', 'green', 'blue'];
  let weave = '';
  for (let i = 0; i < seg; i++) {
    const a = -Math.PI / 2 + i * step;
    weave += `<path d="M ${pt(1, a)} L ${pt(1, a + step / 2)} L ${pt(1, a + step)}`
      + ` L ${pt(K, a + step + skew)} L ${pt(K, a + step / 2 + skew)} L ${pt(K, a + skew)} Z"`
      + ` fill="${fill(p, hues[i % hues.length])}"/>`;
  }

  // the two ends, knotted together off the near side of the loop and left
  // hanging — one thread each, and never a matched pair
  const tails = `<g>
      <path d="M 27.6 60 Q 27.8 77 33.8 92.6 L 37.8 90.6 Q 33.4 75.6 33.6 58.4 Z"
            fill="${fill(p, 'pink')}"/>
      <path d="M 33 64.6 Q 38.4 78 48.6 88.6 L 51.2 85.4 Q 42.4 75.6 38.6 62.6 Z"
            fill="${fill(p, 'blue')}"/>
    </g>`;

  const body = [
    // bare thread under the weave, the paper left showing through the loop
    `<path fill-rule="evenodd" d="${ell(1)}${ell(K)}" fill="${fill(p, 'paper')}"/>`,
    weave,
    tails,
  ];

  const detail = [
    // the knot the two ends are tied off in, wrapped across the band
    `<g><ellipse cx="32.5" cy="58.5" rx="8.6" ry="6" transform="rotate(-48 32.5 58.5)"
                 fill="${fill(p, 'gold')}"/>
        ${dab(p, 35.8, 91.6, 2.8, 2.2, -32, 'pink')}
        ${dab(p, 50, 87, 2.6, 2.1, 36, 'blue')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="92" rx="32" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.34"/>`,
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
