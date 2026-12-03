/**
 * 3Q card art — the "research B" batch: the small distractions and small
 * pleasures of a working week, painted in the ragged watercolour technique.
 * Same hand as scenes-reference.js: a handful of pale washes, nothing
 * outlined, nothing black, one object per card so the thing still reads in a
 * player's hand at thumbnail size.
 *
 *   read-a-book-for-fun     a novel lying open with a mug of tea beside it
 *   get-distracted          a phone face-up, notifications floating off it
 *   sit-and-get-distracted  the back of a head in front of a lit screen
 *   no-headphones           headphones set down unused while the room is loud
 *   writers-block           a typewriter with a blank sheet rolled into it
 *   bail-on-a-hangout       the party going on outside your window
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

const n = (v) => Number(v).toFixed(2);

// a rounded rectangle as a path, so it can be used as the outside — or the
// cut-out hole — of an evenodd wash the way the reference books are built
function rrect(x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  return `M ${n(x + k)} ${n(y)} h ${n(w - 2 * k)} a ${n(k)} ${n(k)} 0 0 1 ${n(k)} ${n(k)}`
    + ` v ${n(h - 2 * k)} a ${n(k)} ${n(k)} 0 0 1 ${n(-k)} ${n(k)}`
    + ` h ${n(-(w - 2 * k))} a ${n(k)} ${n(k)} 0 0 1 ${n(-k)} ${n(-k)}`
    + ` v ${n(-(h - 2 * k))} a ${n(k)} ${n(k)} 0 0 1 ${n(k)} ${n(-k)} Z`;
}

// an ellipse written as a subpath, for cutting a hole in a wash
function ehole(cx, cy, rx, ry) {
  return ` M ${n(cx - rx)} ${n(cy)} a ${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0`
    + ` a ${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0 Z`;
}

// a band of arc — a mug handle, a headband, a ring of noise. Kept thick:
// anything under about two units is eaten by the displacement.
function band(cx, cy, rOut, rIn, a0, a1) {
  const P = (r, a) => `${n(cx + Math.cos((a * Math.PI) / 180) * r)} `
    + `${n(cy + Math.sin((a * Math.PI) / 180) * r)}`;
  const big = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M ${P(rOut, a0)} A ${n(rOut)} ${n(rOut)} 0 ${big} 1 ${P(rOut, a1)}`
    + ` L ${P(rIn, a1)} A ${n(rIn)} ${n(rIn)} 0 ${big} 0 ${P(rIn, a0)} Z`;
}

// a line of type: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.1) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`
    + ` rx="${n(h / 2)}" fill="${fill(p, 'sepia')}"/>`;
}

// a sheet of paper screwed up and thrown: a circle knocked out of round
function crumple(p, cx, cy, r) {
  const pts = [1.0, 0.82, 1.06, 0.86, 1.0, 0.78, 1.04, 0.88, 0.98];
  let d = '';
  pts.forEach((k, i) => {
    const a = (i / pts.length) * Math.PI * 2 - 0.5;
    const x = cx + Math.cos(a) * r * k, y = cy + Math.sin(a) * r * k * 0.92;
    d += `${i ? ' L' : 'M'} ${n(x)} ${n(y)}`;
  });
  return `<path d="${d} Z" fill="${fill(p, 'cream', true)}"/>`;
}

// steam, or any warm breath of nothing: a ribbon that doubles back on itself
function steam(p, x, y, h, w, hue = 'blue') {
  return `<path d="M ${n(x)} ${n(y)} C ${n(x - w * 1.6)} ${n(y - h * 0.34)}`
    + ` ${n(x + w * 1.6)} ${n(y - h * 0.62)} ${n(x - w * 0.5)} ${n(y - h)}`
    + ` L ${n(x - w * 0.5 + w)} ${n(y - h)}`
    + ` C ${n(x + w * 2.6)} ${n(y - h * 0.62)} ${n(x - w * 0.6)} ${n(y - h * 0.34)}`
    + ` ${n(x + w)} ${n(y)} Z" fill="${fill(p, hue)}" opacity="0.27"/>`;
}

// a speech bubble of the sort that will not leave you alone
function bubble(p, cx, cy, r, hue, tail) {
  const t = tail
    ? `<path d="M ${n(cx + tail[0] * r)} ${n(cy + tail[1] * r)}`
      + ` L ${n(cx + tail[0] * r * 2.0)} ${n(cy + tail[1] * r * 2.0)}`
      + ` L ${n(cx + tail[0] * r * 0.45 - tail[1] * r * 0.8)}`
      + ` ${n(cy + tail[1] * r * 0.45 + tail[0] * r * 0.8)} Z"`
      + ` fill="${fill(p, hue)}"/>`
    : '';
  return `<g><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"`
    + ` fill="${fill(p, hue, true)}"/>${t}</g>`;
}

/* ------------------------------------------------- read a book for fun */
// A novel left open on the table with a mug beside it. The book is built the
// way the reference books are: one cover wash with a hole cut in it, and the
// bare cream of the page block showing through the hole.

function readABookForFun(p) {
  const outer = 'M 5 57 Q 27 46.5 50 53.5 Q 73 46.5 95 57 L 90 84'
    + ' Q 70 74 50 80 Q 30 74 10 84 Z';
  const pages = 'M 9.6 60.2 Q 28.6 51 50 57.4 Q 71.4 51 90.4 60.2 L 86.4 80.2'
    + ' Q 69 71 50 76.6 Q 31 71 13.6 80.2 Z';

  const mug = 'M 60 26 L 86 26 L 82.6 54 Q 73 58.8 63.4 54 Z';

  const body = [
    // the mug first: the book is laid down in front of it and hides its foot
    `<g><path d="${band(88.6, 37, 8.8, 4.8, 268, 95)}" fill="${fill(p, 'green')}"/>
        <path d="${mug}" fill="${fill(p, 'green', true)}"/>
        <ellipse cx="73" cy="26.4" rx="13.4" ry="3.6" fill="${fill(p, 'cream')}"/></g>`,
    // the book: cream underneath, the cover laid over it with the page block
    // knocked out so the fore-edge is bare paper
    `<g><path d="${outer}" fill="${fill(p, 'cream')}"/>
        <path fill-rule="evenodd" d="${outer} ${pages}" fill="${fill(p, 'pink')}"/></g>`,
  ];

  const detail = [
    // the crease where the two halves fall away from the spine
    `<path d="M 47.4 55 Q 50 54.3 52.6 55 L 52.6 78.8 Q 50 79.5 47.4 78.8 Z"
           fill="${fill(p, 'gold')}" opacity="0.65"/>`,
    `<g opacity="0.5">
       ${line(p, 17, 64, 25)}${line(p, 17, 69, 22)}${line(p, 18, 74, 18)}
       ${line(p, 58, 64, 25)}${line(p, 61, 69, 22)}${line(p, 64, 74, 18)}
     </g>`,
    `<g>${steam(p, 65.5, 24, 10, 3.6)}${steam(p, 77, 23.5, 7.5, 3.2)}</g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="50" cy="88" rx="42" ry="4.4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------------ get distracted */
// A phone lying face up, tipped off square, with the day's noise bubbling out
// of it. Nothing else on the card: the thing is worth nothing.

function getDistracted(p) {
  const shell = rrect(33, 33, 35, 58, 6.5);
  const glass = rrect(36.3, 36.5, 28.4, 51, 4.4);

  const body = [
    `<g transform="rotate(-13 50 62)">
       <path d="${shell}" fill="${fill(p, 'cream')}"/>
       <path fill-rule="evenodd" d="${shell} ${glass}" fill="${fill(p, 'purple')}"/>
     </g>`,
    `<g>${bubble(p, 77, 27, 9.4, 'pink', [-0.66, 0.78])}
        ${bubble(p, 88, 11, 5.4, 'gold')}</g>`,
    `<g>${bubble(p, 19, 31, 7.6, 'green', [0.72, 0.72])}
        ${bubble(p, 9.5, 15, 4.6, 'blue')}</g>`,
  ];

  const detail = [
    `<g transform="rotate(-13 50 62)" opacity="0.55">
       ${line(p, 41, 46, 19)}${line(p, 41, 52.5, 13)}
       ${line(p, 41, 62, 17)}${line(p, 41, 68.5, 10)}
     </g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="51" cy="93" rx="23" ry="3.6"
               fill="${fill(p, 'purple')}" opacity="0.3"/>`,
  };
}

/* --------------------------------------------- sit and get distracted */
// Seen from behind: your own head, the lit screen in front of it, and the
// noise arriving over both shoulders.

function sitAndGetDistracted(p) {
  const shell = rrect(21, 13, 58, 36, 3.4);
  const glass = rrect(24.6, 16.6, 50.8, 28.8, 2);
  const base = 'M 15 57 L 85 57 L 78.5 49 L 21.5 49 Z';

  const body = [
    `<g><path d="${shell}" fill="${fill(p, 'cream')}"/>
        <path fill-rule="evenodd" d="${shell} ${glass}" fill="${fill(p, 'blue')}"/></g>`,
    `<g><path d="${base}" fill="${fill(p, 'paper')}"/>
        <path d="${base}" fill="url(#${p}shade)"/></g>`,
    // the back of a head and a pair of shoulders, nearer to us than the desk
    `<g><path d="M 18 100 C 18 87.5 31 81.5 50 81.5 C 69 81.5 82 87.5 82 100 Z"
              fill="${fill(p, 'green')}"/>
        <path d="M 50 58.4 C 59.4 58.4 64.2 64.6 64.2 72.4 C 64.2 79.8 58.6 85.6 50 85.6
                 C 41 85.6 35.4 79.6 35.6 71.8 C 35.8 64 41 58.4 50 58.4 Z"
              fill="${fill(p, 'sepia', true)}"/></g>`,
    `<g>${bubble(p, 10.5, 15, 7.2, 'pink', [0.74, 0.7])}
        ${bubble(p, 89, 12, 6.2, 'gold', [-0.74, 0.7])}
        ${bubble(p, 91.5, 30, 4.2, 'green')}</g>`,
  ];

  const detail = [
    `<g opacity="0.45">${line(p, 30, 22, 26)}${line(p, 30, 28, 19)}
        ${line(p, 30, 34, 23)}${line(p, 30, 39.6, 12)}</g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="50" cy="58" rx="40" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.34"/>`,
  };
}

/* -------------------------------------------------------------- no headphones */
// The headphones are on the table, not on anybody's ears, and the room is
// arriving in the corner of the card in rings.

function noHeadphones(p) {
  const C = [46, 52];
  const cup = (cx, cy, rot) =>
    `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="12.6" ry="16.2"
              transform="rotate(${rot} ${n(cx)} ${n(cy)})"
              fill="${fill(p, 'purple', true)}"/>`;
  const pad = (cx, cy, rot) =>
    `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="7" ry="10"
              transform="rotate(${rot} ${n(cx)} ${n(cy)})"
              fill="${fill(p, 'cream')}"/>`;
  const L = [C[0] - 30, C[1] + 2], R = [C[0] + 30, C[1] + 2];

  const body = [
    `<g transform="rotate(-5 ${C[0]} ${C[1]})">
       <path d="${band(C[0], C[1], 29.5, 20.8, 184, 356)}" fill="${fill(p, 'purple')}"/>
       ${cup(L[0], L[1], -10)}${cup(R[0], R[1], 10)}
     </g>`,
    `<g transform="rotate(-5 ${C[0]} ${C[1]})">
       ${pad(L[0], L[1], -10)}${pad(R[0], R[1], 10)}
     </g>`,
  ];

  // the noise nobody is keeping to themselves, arriving over the corner
  const rings = [[24, 3.8], [33, 3.6], [42, 3.4]]
    .map(([r, t], i) => `<path d="${band(97, 4, r, r - t, 96, 166)}"
            fill="${fill(p, 'pink')}" opacity="${(0.92 - i * 0.14).toFixed(2)}"/>`)
    .join('');

  const detail = [
    rings,
    `<g><path d="${band(C[0], C[1], 25.4, 23.8, 196, 344)}"
        transform="rotate(-5 ${C[0]} ${C[1]})" fill="${HUE.gold}" fill-opacity="0.3"/></g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="46" cy="76" rx="38" ry="4.6"
               fill="${fill(p, 'purple')}" opacity="0.3"/>`,
  };
}

/* ---------------------------------------------------------------- writer's block */
// A typewriter with a sheet rolled in and not one word on it, and the one
// sentence that did get written balled up beside it.

function writersBlock(p) {
  // the body: a wedge, narrow at the carriage and wide where it meets the desk
  const shell = 'M 17 82 Q 13 82 13.6 78 L 18.6 53 Q 19.1 49.6 22.5 49.6'
    + ' L 77.5 49.6 Q 80.9 49.6 81.4 53 L 86.4 78 Q 87 82 83 82 Z';

  const body = [
    // the sheet rolled in, and not one word on it
    `<g transform="rotate(-4 51 24)">
       <rect x="33" y="3" width="37" height="42" rx="1.4" fill="${fill(p, 'cream')}"/>
     </g>`,
    // the platen, with a knob on each end
    `<g><path d="${rrect(21, 38, 58, 11.5, 5.75)}" fill="${fill(p, 'gold')}"/>
        <circle cx="21.5" cy="43.8" r="5.6" fill="${fill(p, 'gold', true)}"/>
        <circle cx="78.5" cy="43.8" r="5.6" fill="${fill(p, 'gold', true)}"/></g>`,
    `<g><path d="${shell}" fill="${fill(p, 'blue', true)}"/>
        <path d="M 14.4 72 L 85.6 72 L 86.4 78 Q 87 82 83 82 L 17 82
                 Q 13 82 13.6 78 Z" fill="url(#${p}shade)"/></g>`,
    crumple(p, 15, 89, 8.6),
  ];

  let keys = '';
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 7; i++) {
      const x = 23.5 + i * 8.8 + row * 4.2, y = 64 + row * 6.6;
      keys += `<circle cx="${n(x)}" cy="${n(y)}" r="2.5" fill="${fill(p, 'paper')}"/>`;
    }
  }

  const detail = [
    keys,
    // the creases in the sheet that did get written on
    `<g opacity="0.5" fill="none" stroke="${HUE.sepia}" stroke-opacity="0.5"
        stroke-width="1.2" stroke-linecap="round">
       <path d="M 9.5 84.5 L 16 89.5 L 11 95"/>
       <path d="M 16 89.5 L 22.5 86"/>
     </g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="50" cy="85" rx="40" ry="4.2"
               fill="${fill(p, 'sepia')}" opacity="0.3"/>`,
  };
}

/* ------------------------------------------------------- bail on a hangout */
// You said no, so here is the window, and there is the party going past it.

function bailOnAHangout(p) {
  const outer = rrect(12, 8, 76, 76, 3);
  const pane = rrect(18, 14, 64, 64, 2);

  const balloon = (q, cx, cy, r, hue) =>
    `<g><ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(r)}" ry="${n(r * 1.12)}"
                 fill="${fill(q, hue, true)}"/>
        <path d="M ${n(cx - r * 0.26)} ${n(cy + r * 1.04)}
                 L ${n(cx + r * 0.26)} ${n(cy + r * 1.04)}
                 L ${n(cx)} ${n(cy + r * 1.42)} Z" fill="${fill(q, hue)}"/></g>`;

  const body = [
    `<path d="${pane}" fill="${fill(p, 'blue')}" opacity="0.72"/>`,
    `<g>${balloon(p, 32, 31, 11.5, 'pink')}${balloon(p, 65, 27, 10, 'green')}
        ${balloon(p, 69, 53, 7.6, 'paper')}</g>`,
    // the frame last, so the window is in front of the evening
    `<g><path fill-rule="evenodd" d="${outer} ${pane}" fill="${fill(p, 'gold')}"/>
        <rect x="47" y="14" width="6" height="64" fill="${fill(p, 'gold')}"/>
        <path d="${rrect(6, 83, 88, 9, 2.4)}" fill="${fill(p, 'gold', true)}"/></g>`,
  ];

  const detail = [
    `<g fill="none" stroke="${HUE.sepia}" stroke-opacity="0.4" stroke-width="1.2"
        stroke-linecap="round">
       <path d="M 32 45 Q 36 58 43 70"/>
       <path d="M 65 39 Q 59 52 52 66"/>
       <path d="M 69 64 Q 68 70 65 74"/>
     </g>`,
  ];

  return {
    body,
    detail,
    shadow: `<ellipse cx="50" cy="94" rx="38" ry="3.6"
               fill="${fill(p, 'sepia')}" opacity="0.26"/>`,
  };
}

/* ------------------------------------------------------------------- export */

export const SCENES = {
  'read-a-book-for-fun': readABookForFun,
  'get-distracted': getDistracted,
  'sit-and-get-distracted': sitAndGetDistracted,
  'no-headphones': noHeadphones,
  'writers-block': writersBlock,
  'bail-on-a-hangout': bailOnAHangout,
};
