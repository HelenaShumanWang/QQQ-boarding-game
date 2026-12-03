/**
 * 3Q card art — the "class" batch: the four fields of study, painted in the
 * ragged watercolour technique. Same hand as scenes-reference.js: a handful of
 * pale washes, no outline, nothing black, and one object per card so the thing
 * still reads at thumbnail size in a player's hand.
 *
 *   arts             a painter's palette, still wet, with the brush laid across it
 *   engineering      two gears, the big one turning the small one
 *   humanities       a quill stood in its inkpot, the feather still on it
 *   social-sciences  three people stood together
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

// a hole cut in a wash: two half arcs, used with fill-rule="evenodd" so the
// paper shows through the way the fore-edge does on the reference books
function hole(cx, cy, r) {
  const d = (n) => n.toFixed(2);
  return ` M ${d(cx - r)} ${d(cy)} a ${d(r)} ${d(r)} 0 1 0 ${d(r * 2)} 0`
    + ` a ${d(r)} ${d(r)} 0 1 0 ${d(-r * 2)} 0 Z`;
}

// a cog: root circle with n chunky teeth stood on it. The teeth are kept wide
// — about a sixth of the turn each — because anything finer is eaten by the
// displacement and gone altogether at thumbnail size.
function cog(cx, cy, rOut, rIn, n, phase = 0) {
  const step = (Math.PI * 2) / n;
  const tip = step * 0.18, root = step * 0.32;
  const P = (r, a) => `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  let d = `M ${P(rIn, phase - root)}`;
  for (let i = 0; i < n; i++) {
    const a = phase + i * step;
    if (i > 0) d += ` A ${rIn} ${rIn} 0 0 1 ${P(rIn, a - root)}`;
    d += ` L ${P(rOut, a - tip)} L ${P(rOut, a + tip)} L ${P(rIn, a + root)}`;
  }
  return d + ` A ${rIn} ${rIn} 0 0 1 ${P(rIn, phase - root)} Z`;
}

// a blot of wet paint
function dab(p, cx, cy, rx, ry, rot, hue) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"`
    + ` transform="rotate(${rot} ${cx} ${cy})" fill="${fill(p, hue, true)}"/>`;
}

// a person seen from the front: head, and shoulders that stop short of the
// bottom so the three of them read as three and not as one mass
function person(p, cx, cy, r, hue, foot = 86) {
  const sw = r * 1.78, top = cy + r * 1.02;
  const n = (v) => v.toFixed(2);
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill(p, hue, true)}"/>`
    + `<path d="M ${n(cx - sw)} ${n(foot)}`
    + ` C ${n(cx - sw)} ${n(top + r * 0.45)} ${n(cx - r * 0.95)} ${n(top)} ${cx} ${n(top)}`
    + ` C ${n(cx + r * 0.95)} ${n(top)} ${n(cx + sw)} ${n(top + r * 0.45)} ${n(cx + sw)} ${n(foot)} Z"`
    + ` fill="${fill(p, hue)}"/>`;
}

// a line of type: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.1) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${(h / 2).toFixed(2)}"`
    + ` fill="${fill(p, 'sepia')}"/>`;
}

/* ------------------------------------------------------------------- arts */
// a palette held flat, five blots of colour still wet on it, the brush laid
// across the corner with its tip in the blue

function arts(p) {
  const shape = `M 12 58 C 12 41 29 33 50 33 C 71 33 86 42 86 56`
    + ` C 86 68 73 74.5 62 73 C 55 72.2 52 75.5 50 79.5`
    + ` C 47 85.5 35 86.5 26 81 C 17.5 75.8 12 68 12 58 Z`;
  const thumb = hole(28.5, 65.5, 6.6);

  const blots = [
    [25.5, 51, 7.0, 5.6, -14, 'pink'],
    [39.5, 44, 7.2, 5.8, 9, 'gold'],
    [53.5, 43.5, 6.8, 5.6, -6, 'green'],
    [67, 48.5, 7.0, 5.8, 16, 'blue'],
    [74, 61.5, 6.4, 5.2, -8, 'purple'],
  ];

  // the brush: handle up and to the right, bristles down in the blue blot.
  // One wash only on the handle — a second laid over it goes to mud, and mud
  // is the darkest thing on the card.
  const bx = 66, by = 52, len = 43;
  const brush = `<g transform="rotate(34 ${bx} ${by})">
      <path d="M ${bx} ${by} C ${bx - 3.4} ${by - 5} ${bx - 3.0} ${by - 8.4} ${bx - 2.9} ${by - 11}
               L ${bx + 2.9} ${by - 11}
               C ${bx + 3.0} ${by - 8.4} ${bx + 3.4} ${by - 5} ${bx} ${by} Z"
            fill="${fill(p, 'sepia')}"/>
      <rect x="${bx - 3.1}" y="${by - 15.6}" width="6.2" height="5.2" rx="1"
            fill="${fill(p, 'gold')}"/>
      <path d="M ${bx - 2.9} ${by - 15.4} L ${bx + 2.9} ${by - 15.4}
               L ${bx + 2.0} ${by - len} L ${bx - 2.0} ${by - len} Z"
            fill="${fill(p, 'gold')}"/>
    </g>`;

  const body = [
    // the board: one pale wash, the thumb hole cut from it so the hole stays
    // bare paper the way the fore-edge does on the reference books
    `<path fill-rule="evenodd" d="${shape}${thumb}" fill="${fill(p, 'paper')}"/>`,
    brush,
  ];

  const detail = [
    // the colour, kept off the heavy washes so it stays clean and wet
    `<g>${blots.map((b) => dab(p, ...b)).join('')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="49" cy="85" rx="36" ry="4.4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------------ engineering */
// two cogs in mesh, the big one blue and the small one brass

function engineering(p) {
  const big = { cx: 41, cy: 45, rOut: 30, rIn: 23 };
  const small = { cx: 76, cy: 74, rOut: 18, rIn: 13.2 };

  const bigD = cog(big.cx, big.cy, big.rOut, big.rIn, 8, -0.19)
    + hole(big.cx, big.cy, 8.4);
  const smallD = cog(small.cx, small.cy, small.rOut, small.rIn, 7, 0.42)
    + hole(small.cx, small.cy, 5.0);

  // one wash each, the brass cog laid over the blue where they mesh: a second
  // wash under either of them turns the middle of the cog grey
  const body = [
    `<path fill-rule="evenodd" d="${bigD}" fill="${fill(p, 'blue')}"/>`,
    `<path fill-rule="evenodd" d="${smallD}" fill="${fill(p, 'gold')}"/>`,
  ];

  const detail = [
    // the spokes: three arms of the big cog's own pigment, left pale
    `<g opacity="0.55">${[0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 - 1.1;
      const x = big.cx + Math.cos(a) * 15.5, y = big.cy + Math.sin(a) * 15.5;
      return `<rect x="${(x - 3.1).toFixed(2)}" y="${(y - 3.1).toFixed(2)}"
                    width="6.2" height="6.2" rx="3.1"
                    fill="${HUE.blue}" fill-opacity="0.5"/>`;
    }).join('')}</g>`,
    `<circle cx="${small.cx}" cy="${small.cy}" r="7.4"
             fill="${HUE.gold}" fill-opacity="0.3"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="52" cy="90" rx="33" ry="4.2"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------------- humanities */
// the quill, stood in the ink: one object for the whole subject, and no book,
// because two other cards in the game are already books

function humanities(p) {
  const T = `rotate(34 33 68)`;             // the quill leans out of the bottle

  // the feather: one pale vane, fuller down its left side the way a flight
  // feather is, with the shaft laid up the middle of it and the bare calamus
  // carrying on down into the ink
  const quill = `<g transform="${T}">
      <path d="M 33 -2 C 19.5 14 17 39 25.5 57 L 33 62.5 L 39.5 57
               C 48 39 45.5 15 33 -2 Z" fill="${fill(p, 'paper')}"/>
      <path d="M 31.2 72 L 34.8 72 L 34 8 L 32 8 Z" fill="${fill(p, 'gold')}"/>
    </g>`;

  // the bottle: squat, shouldered, with a collar at the neck — never the
  // straight-sided pot that would make the feather a houseplant
  const bottle = `<g>
      <rect x="25.6" y="58" width="15" height="12" rx="2" fill="${fill(p, 'blue')}"/>
      <path d="M 16.6 68.5 L 49.4 68.5 L 47.6 87.6 C 47.3 90.4 41.6 91.5 33 91.5
               C 24.4 91.5 18.7 90.4 18.4 87.6 Z" fill="${fill(p, 'blue')}"/>
      <rect x="22.6" y="52.6" width="21" height="7.6" rx="2.6" fill="${fill(p, 'gold')}"/>
    </g>`;

  // the barbs: short bars swept back off the shaft, the same warm pale mark
  // every line of type in the set is made of
  const barb = (y, side, w) =>
    `<g transform="rotate(${side * 36} 33 ${y})">`
    + line(p, side < 0 ? 33 - w : 33, y - 1.4, w, 2.8) + `</g>`;
  const barbs = [[12, 8.5], [21, 10], [30, 10], [39, 9], [48, 7]]
    .map(([y, w]) => barb(y, -1, w) + barb(y, 1, w * 0.84)).join('');

  const body = [quill, bottle];

  const detail = [
    `<g transform="${T}" opacity="0.52">${barbs}</g>`,
    // the ink itself, stood in the bottom of the glass
    `<path d="M 18.2 79.5 L 47.8 79.5 L 47.6 87.6 C 47.3 90.4 41.6 91.5 33 91.5
             C 24.4 91.5 18.7 90.4 18.4 87.6 Z" fill="${HUE.purple}" fill-opacity="0.46"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="37" cy="91" rx="30" ry="4.2"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* -------------------------------------------------------- social-sciences */
// three people stood close, the one in the middle a step in front

function socialSciences(p) {
  const body = [
    person(p, 22.5, 47.5, 8.8, 'green'),
    person(p, 77.5, 48.5, 8.4, 'blue'),
    person(p, 50, 38, 10.2, 'pink'),
  ];

  const detail = [
    // the light on the three of them, caught on the near side of each head
    `<g>
       <ellipse cx="18.6" cy="44.6" rx="3.4" ry="2.4" transform="rotate(-34 18.6 44.6)"
                fill="${HUE.cream}" fill-opacity="0.3"/>
       <ellipse cx="45.2" cy="34.8" rx="3.8" ry="2.7" transform="rotate(-34 45.2 34.8)"
                fill="${HUE.cream}" fill-opacity="0.3"/>
       <ellipse cx="73.6" cy="45.6" rx="3.2" ry="2.3" transform="rotate(-34 73.6 45.6)"
                fill="${HUE.cream}" fill-opacity="0.3"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="88" rx="38" ry="4.6"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  arts,
  engineering,
  humanities,
  'social-sciences': socialSciences,
};
