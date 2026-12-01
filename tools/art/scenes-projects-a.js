/**
 * 3Q card art — the "projects A" batch, painted in the ragged watercolour
 * technique. Same hand as scenes-reference.js: a handful of pale washes, no
 * outline, no black, one object per card so it still reads in a player's hand.
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

// a crescent: a half-circle out, then a lazier arc back, which leaves a lune
// about r/1.8 thick at its waist — thin enough to be a moon, fat enough to
// survive the displacement
function crescent(cx, cy, r) {
  const back = (r * 1.45).toFixed(2);
  return `M ${cx} ${(cy - r).toFixed(2)}`
    + ` A ${r} ${r} 0 0 1 ${cx} ${(cy + r).toFixed(2)}`
    + ` A ${back} ${back} 0 0 0 ${cx} ${(cy - r).toFixed(2)} Z`;
}

// a person seen from the front: head, and shoulders that run off the bottom
function person(p, cx, cy, r, hue) {
  const sw = r * 1.75, top = cy + r * 0.92, foot = cy + r * 4;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill(p, hue, true)}"/>`
    + `<path d="M ${(cx - sw).toFixed(2)} ${foot.toFixed(2)}`
    + ` C ${(cx - sw).toFixed(2)} ${(top + r * 0.3).toFixed(2)}`
    + ` ${(cx - r * 0.9).toFixed(2)} ${top.toFixed(2)} ${cx} ${top.toFixed(2)}`
    + ` C ${(cx + r * 0.9).toFixed(2)} ${top.toFixed(2)}`
    + ` ${(cx + sw).toFixed(2)} ${(top + r * 0.3).toFixed(2)} ${(cx + sw).toFixed(2)} ${foot.toFixed(2)} Z"`
    + ` fill="${fill(p, hue)}"/>`;
}

// a line of type: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.1) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${(h / 2).toFixed(2)}"`
    + ` fill="${fill(p, 'sepia')}"/>`;
}

// four-pointed sparkle
function spark(p, cx, cy, s, hue = 'gold') {
  const k = s * 0.42;
  return `<path d="M ${cx} ${(cy - s).toFixed(2)}`
    + ` Q ${(cx + k).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + s).toFixed(2)} ${cy}`
    + ` Q ${(cx + k).toFixed(2)} ${(cy + k).toFixed(2)} ${cx} ${(cy + s).toFixed(2)}`
    + ` Q ${(cx - k).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - s).toFixed(2)} ${cy}`
    + ` Q ${(cx - k).toFixed(2)} ${(cy - k).toFixed(2)} ${cx} ${(cy - s).toFixed(2)} Z"`
    + ` fill="${fill(p, hue)}"/>`;
}

// a crotchet, kept fat enough that the stem survives the displacement
function note(p, cx, cy, s, tilt, hue = 'purple') {
  const st = (n) => (n * s).toFixed(2);
  return `<g transform="rotate(${tilt} ${cx} ${cy})">
      <ellipse cx="${cx}" cy="${cy}" rx="${st(4.6)}" ry="${st(3.5)}"
               transform="rotate(-20 ${cx} ${cy})" fill="${fill(p, hue)}"/>
      <path d="M ${(cx + 2.9 * s).toFixed(2)} ${(cy - 0.9 * s).toFixed(2)}
               h ${st(2.7)} v ${st(-12.5)} h ${st(-2.7)} Z" fill="${fill(p, hue)}"/>
      <path d="M ${(cx + 5.6 * s).toFixed(2)} ${(cy - 13.4 * s).toFixed(2)}
               q ${st(5.4)} ${st(2.6)} ${st(3.2)} ${st(8.2)}
               q ${st(1.0)} ${st(-5.2)} ${st(-3.2)} ${st(-5.4)} Z" fill="${fill(p, hue)}"/>
    </g>`;
}

/* ---------------------------------------------------- group-lab-report */
// four people stood behind one bound report, and the moon already up

function groupLabReport(p) {
  const heads = [[19, 31, 'green'], [37, 27.5, 'pink'], [55, 28.5, 'blue'], [72, 32, 'purple']];

  const body = [
    `<g>${heads.map(([x, y, h]) => person(p, x, y, 7.4, h)).join('')}</g>`,
    // the report, set down in front of all four: a cream wash laid first so the
    // four of them do not show through the page
    `<g transform="rotate(-2.4 50 68)">
       <rect x="13" y="50" width="74" height="38" rx="2" fill="${fill(p, 'cream')}"/>
       <rect x="13" y="50" width="74" height="38" rx="2" fill="${fill(p, 'paper')}"/>
     </g>`,
    // its binding strip
    `<g transform="rotate(-2.4 50 68)">
       <rect x="13" y="50" width="10" height="38" rx="2" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  const detail = [
    `<g transform="rotate(-2.4 50 68)" opacity="0.82">
       ${line(p, 29.5, 57, 44, 2.6)}
       ${line(p, 29.5, 65, 32)}
       ${line(p, 29.5, 71.5, 38)}
       ${line(p, 29.5, 78, 24)}
     </g>`,
    // the moon, because it is due at midnight
    `<g transform="rotate(-28 84 13)" opacity="0.92">
       <path d="${crescent(84, 13, 9.2)}" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="91" rx="38" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* --------------------------------------------------------- start-a-club */
// the recruiting poster, pizza promised, tear-off tabs already started

function startAClub(p) {
  const x0 = 24, x1 = 76, top = 11, hem = 74, teeth = 5, tw = 8.6;
  const gap = ((x1 - x0) - teeth * tw) / (teeth - 1);

  let comb = '';
  for (let i = 0; i < teeth; i++) {
    comb += ` v 12 h ${(-tw).toFixed(2)} v -12`;
    if (i < teeth - 1) comb += ` h ${(-gap).toFixed(2)}`;
  }
  const poster = `M ${x0} ${top} H ${x1} V ${hem}${comb} Z`;

  // one slice, crust up
  const wedge = `M 50 63 L 33.5 31 Q 50 22.5 66.5 31 Z`;
  const crust = `M 33.5 31 Q 50 22.5 66.5 31 Q 50 28.4 33.5 31 Z`;

  const body = [
    `<g transform="rotate(-2 50 50)">
       <path d="${poster}" fill="${fill(p, 'cream')}"/>
       <path d="${poster}" fill="${fill(p, 'paper')}"/>
     </g>`,
    `<g transform="rotate(-2 50 50)"><path d="${wedge}" fill="${fill(p, 'gold', true)}"/></g>`,
    `<g transform="rotate(-2 50 50)"><path d="${crust}" fill="${fill(p, 'cream')}"/></g>`,
  ];

  const detail = [
    `<g transform="rotate(-2 50 50)">
       <circle cx="44" cy="39" r="3" fill="${fill(p, 'pink')}"/>
       <circle cx="56.5" cy="37.5" r="2.7" fill="${fill(p, 'pink')}"/>
       <circle cx="50" cy="49" r="2.8" fill="${fill(p, 'pink')}"/>
     </g>`,
    `<g transform="rotate(-2 50 50)" opacity="0.78">
       ${line(p, 35, 66, 30, 2.4)}
       ${line(p, 40, 71.5, 20, 1.9)}
     </g>`,
    // the pin holding it to the corridor board
    `<g><circle cx="50" cy="15" r="4" fill="${fill(p, 'pink', true)}"/></g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="51" cy="92" rx="26" ry="3.2"
               fill="${fill(p, 'purple')}" opacity="0.26"/>`,
  };
}

/* -------------------------------------------------------- hackathon-app */
// hour 47: the laptop, the half-built screen, and it compiles

function hackathonApp(p) {
  const tilt = `rotate(-1.6 50 48)`;

  const body = [
    // the lid, leaning back a touch so it is not a drawn rectangle
    `<g transform="${tilt}">
       <path d="M 16.5 15.5 L 84 16.8 L 85.5 60.5 L 15 60.5 Z" rx="3"
             fill="${fill(p, 'gold')}"/>
     </g>`,
    // the screen
    `<g transform="${tilt}">
       <path d="M 21 20.5 L 79.5 21.6 L 80.6 55.5 L 20 55.5 Z" fill="${fill(p, 'blue')}"/>
     </g>`,
    // the deck, running away from us, bowed where it meets the desk
    `<g transform="${tilt}">
       <path d="M 15 60.5 L 85.5 60.5 L 94 72 Q 50 76.5 6 72 Z" fill="${fill(p, 'gold', true)}"/>
     </g>`,
  ];

  const detail = [
    // the app: a bar across the top and two panels, one of them unfinished
    `<g transform="${tilt}" opacity="0.9">
       <rect x="24" y="24.5" width="52" height="6.2" rx="1.4" fill="${fill(p, 'pink')}"/>
       <rect x="24" y="34" width="22" height="17.5" rx="1.4" fill="${fill(p, 'green')}"/>
       <rect x="50" y="34" width="26" height="7.4" rx="1.4" fill="${fill(p, 'cream')}"/>
       <rect x="50" y="45" width="16" height="6.6" rx="1.4" fill="${fill(p, 'cream')}"/>
     </g>`,
    // keys and trackpad, so the slab of the deck is broken up and reads
    `<g transform="${tilt}" opacity="0.72">
       <path d="M 21.5 62.5 L 78.5 62.5 L 83 69 L 17 69 Z" fill="${fill(p, 'cream')}"/>
       <ellipse cx="50" cy="72" rx="9.5" ry="2.1" fill="${fill(p, 'cream')}"/>
     </g>`,
    `<g>${spark(p, 91, 10, 5.2)}${spark(p, 79, 6.5, 3.2)}${spark(p, 8.5, 11, 4)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="78" rx="40" ry="3.8"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* --------------------------------------------------- throw-a-dorm-party */
// the bowl everyone stands around, and the playlist over the top of it

function throwADormParty(p) {
  // the snacks: popcorn, each piece three lobes so the heap has the bumpy
  // outline that says popcorn and not dumpling
  const corn = [[26, 54, 3.5, -22, 'cream'], [34, 47, 4.3, 12, 'paper'],
                [42, 52, 3.4, 0, 'gold'], [44, 42, 4.1, -14, 'cream'],
                [53, 46, 4.0, 20, 'cream'], [59, 52, 3.2, -8, 'gold'],
                [64, 45, 3.8, 16, 'paper'], [71, 53, 3.4, -18, 'cream'],
                [50, 55, 3.6, 6, 'paper']];
  const spilled = [[12, 83, 3.0, -20, 'paper'], [89, 85, 2.6, 14, 'cream']];
  const lump = ([x, y, r, rot, h]) => {
    const lobes = [[0, -0.62], [-0.68, 0.42], [0.68, 0.42]].map(([dx, dy]) =>
      `<circle cx="${(x + dx * r).toFixed(2)}" cy="${(y + dy * r).toFixed(2)}"
               r="${(r * 0.78).toFixed(2)}" fill="${fill(p, h, true)}"/>`).join('');
    return `<g transform="rotate(${rot} ${x} ${y})">${lobes}</g>`;
  };

  const body = [
    `<g>${corn.map(lump).join('')}</g>`,
    // the bowl, wide and shallow, the sort that gets emptied first
    `<path d="M 16 58 Q 19 87 50 87 Q 81 87 84 58 Z" fill="${fill(p, 'pink')}"/>`,
    // its lip, a second wash run round the rim so you can see into it
    `<path d="M 16 58 Q 50 51 84 58 Q 50 65.5 16 58 Z" fill="${fill(p, 'pink')}"/>`,
    `<g>${spilled.map(lump).join('')}</g>`,
  ];

  const detail = [
    `<g>${note(p, 79, 28, 1.1, 10)}</g>`,
    `<g>${note(p, 16, 21, 0.9, -12)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="91" rx="33" ry="3.6"
               fill="${fill(p, 'purple')}" opacity="0.3"/>`,
  };
}

/* ------------------------------------------------------- research-poster */
// the board on its easel, three bars you can read from the far wall

function researchPoster(p) {
  const base = 62;
  const bars = [[20, 38, 'green'], [40, 26, 'blue'], [60, 42, 'pink']];

  const body = [
    // easel: warm light legs, braced, so the board is stood up and not hung
    `<g><path d="M 25 59 L 30.5 59 L 22 93 L 15.5 93 Z" fill="${fill(p, 'gold')}"/>
        <path d="M 69.5 59 L 75 59 L 84.5 93 L 78 93 Z" fill="${fill(p, 'gold')}"/>
        <path d="M 24 79 L 76 79 L 77 82.6 L 23 82.6 Z" fill="${fill(p, 'gold')}"/></g>`,
    // the board
    `<g transform="rotate(-0.8 50 39)">
       <rect x="9" y="10" width="82" height="58" rx="1.8" fill="${fill(p, 'cream')}"/>
       <rect x="9" y="10" width="82" height="58" rx="1.8" fill="${fill(p, 'paper')}"/>
     </g>`,
    // the chart, drawn big enough to read from the far wall
    `<g transform="rotate(-0.8 50 39)">${bars.map(([x, y, h]) =>
        `<rect x="${x}" y="${y}" width="17" height="${(base - y).toFixed(1)}" rx="0.8"
               fill="${fill(p, h, true)}"/>`).join('')}</g>`,
    // the title band
    `<g transform="rotate(-0.8 50 39)">
       <rect x="15" y="15.5" width="70" height="6.6" rx="1.6" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  const detail = [
    // the baseline the bars stand on
    `<g transform="rotate(-0.8 50 39)">
       <rect x="17" y="${base}" width="62" height="2.4" rx="1.2"
             fill="${HUE.sepia}" fill-opacity="0.38"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="94" rx="34" ry="3.2"
               fill="${fill(p, 'gold')}" opacity="0.38"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'group-lab-report': groupLabReport,
  'start-a-club': startAClub,
  'hackathon-app': hackathonApp,
  'throw-a-dorm-party': throwADormParty,
  'research-poster': researchPoster,
};
