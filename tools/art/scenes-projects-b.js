/**
 * 3Q card art — project cards, batch B.
 *
 * Painted in the house technique: flat pale washes pushed through the ragged
 * displacement filters in watercolour.js, pigment pooled at every edge.
 * Same habits as scenes-reference.js — one object per card, big enough to
 * read in a player's hand, bare paper left as a hole in the wash rather than
 * painted over, nothing outlined and nothing black.
 */

import { fill, HUE } from './watercolour.js';

/* --------------------------------------------------------------- helpers */

// a wedge of light thrown off something, the way the festival sun throws rays
function rays(p, cx, cy, r0, r1, half, n, a0, a1, hue = 'gold') {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
    const x0 = cx + c * r0, y0 = cy + s * r0;
    const x1 = cx + c * r1, y1 = cy + s * r1;
    return `<path d="M ${(x0 + nx * half).toFixed(2)} ${(y0 + ny * half).toFixed(2)}`
      + ` L ${(x0 - nx * half).toFixed(2)} ${(y0 - ny * half).toFixed(2)}`
      + ` L ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${fill(p, hue)}"/>`;
  }).join('');
}

// a leg, splayed: thicker at the foot than at the shoulder
function leg(xTop, yTop, xFoot, yFoot, wTop, wFoot) {
  return `<path d="M ${xTop - wTop / 2} ${yTop} L ${xTop + wTop / 2} ${yTop}`
    + ` L ${xFoot + wFoot / 2} ${yFoot} L ${xFoot - wFoot / 2} ${yFoot} Z"/>`;
}

// a rectangle of wash with a window cut out of it, so the paper below shows
// through — the book fore-edge trick from the reference sheet
function window_(x, y, w, h, ix, iy, iw, ih) {
  return `M ${x} ${y} h ${w} v ${h} h ${-w} Z`
    + ` M ${ix} ${iy} h ${iw} v ${ih} h ${-iw} Z`;
}

/* ---------------------------------------------------------- startup-pitch */
// five minutes to sell your big idea — one bulb, lit, throwing light

function startupPitch(p) {
  const glass = `M 30 42
    C 30 27 39 19 50 19
    C 61 19 70 27 70 42
    C 70 51.5 64 55 62.4 64
    L 37.6 64
    C 36 55 30 51.5 30 42 Z`;

  const body = [
    // the screw base
    `<rect x="38.6" y="61" width="22.8" height="21" rx="3" fill="${fill(p, 'gold')}"/>`,
    // the glass, lit from inside
    `<path d="${glass}" fill="url(#${p}sun)"/>`,
    rays(p, 50, 41, 25.5, 32, 2.4, 9, -Math.PI * 0.98, -Math.PI * 0.02),
  ];

  const detail = [
    // the filament: two wires and the hot arch between them
    `<path d="M 44.6 61 L 45.4 53.5 C 45.4 47.4 54.6 47.4 54.6 53.5 L 55.4 61"
           fill="none" stroke="${HUE.gold}" stroke-opacity="0.6" stroke-width="2.2"
           stroke-linecap="round" stroke-linejoin="round"/>`,
    // threads on the base
    `<g opacity="0.5">
       <rect x="38.8" y="66.5" width="22.4" height="3.2" rx="1.6" fill="${HUE.sepia}"/>
       <rect x="39.6" y="73.4" width="20.8" height="3.2" rx="1.6" fill="${HUE.sepia}"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="88" rx="25" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ----------------------------------------------------------- student-film */
// write the script, convince your friends to act for free — a clapperboard,
// slate below, the striped arm propped open above it

function studentFilm(p) {
  const nStripe = 6, armW = 68, armH = 12.6;
  let stripes = '';
  for (let i = 0; i < nStripe; i++) {
    const x = -1 + i * (armW / nStripe);
    stripes += `<path d="M ${x.toFixed(2)} ${-armH} L ${(x + 5.8).toFixed(2)} ${-armH}`
      + ` L ${(x + 9.8).toFixed(2)} 0 L ${(x + 4).toFixed(2)} 0 Z"`
      + ` fill="${fill(p, 'purple')}" opacity="0.9"/>`;
  }

  const body = [
    // the slate: a purple board with its writing panel left as bare paper
    `<g transform="rotate(-5 50 65)">
       <rect x="13" y="44" width="72" height="38" rx="2.4" fill="${fill(p, 'cream')}"/>
       <path fill-rule="evenodd" d="${window_(13, 44, 72, 38, 20.5, 53, 57, 21)}"
             fill="${fill(p, 'purple')}"/>
     </g>`,
    // the clapper arm, hinged at the slate's top corner and held open
    `<g transform="translate(16.5 44.6) rotate(-19)">
       <rect x="-1" y="${-armH}" width="${armW}" height="${armH}" rx="1.6"
             fill="${fill(p, 'paper')}"/>
       <g clip-path="url(#${p}clap)">${stripes}</g>
     </g>`,
  ];

  const detail = [
    // the scene and take, written up in pale brown and no darker
    `<g transform="rotate(-5 50 65)" opacity="0.74">
       <rect x="25" y="59.5" width="34" height="2.9" rx="1.45" fill="${fill(p, 'sepia')}"/>
       <rect x="25" y="66" width="48" height="2.4" rx="1.2" fill="${fill(p, 'sepia')}"/>
       <rect x="25" y="71.8" width="26" height="2.4" rx="1.2" fill="${fill(p, 'sepia')}"/>
     </g>`,
    // the hinge pin
    `<circle cx="17.4" cy="45.6" r="2.5" fill="${fill(p, 'gold')}" opacity="0.85"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="88" rx="33" ry="4"
               fill="${fill(p, 'purple')}" opacity="0.3"/>`,
    extraDefs: `<clipPath id="${p}clap">`
      + `<rect x="-1" y="${-armH}" width="${armW}" height="${armH}" rx="1.6"/></clipPath>`,
  };
}

/* -------------------------------------------------------- teach-a-workshop */
// explain your favourite topic to a room of strangers — a flip chart on its
// easel, one diagram up, the rest still to come

function teachAWorkshop(p) {
  const body = [
    // the easel: two legs splayed wide, a tray slung between them
    `<g fill="${fill(p, 'gold')}">
       ${leg(40, 56, 21, 89, 4.8, 5.8)}
       ${leg(60, 56, 79, 89, 4.8, 5.8)}
       <rect x="26" y="70.5" width="48" height="4.4" rx="2.2"/>
     </g>`,
    // the pad of paper
    `<g transform="rotate(-1.2 50 37)">
       <rect x="18" y="12" width="64" height="51" rx="1.6" fill="${fill(p, 'cream')}"/>
     </g>`,
    // the clamp along the top
    `<rect x="19.5" y="9.6" width="61" height="6.4" rx="2" fill="${fill(p, 'gold')}"/>`,
    // the thing being explained
    `<circle cx="32.5" cy="33" r="9.8" fill="${fill(p, 'green', true)}"/>`,
  ];

  const detail = [
    `<g opacity="0.76">
       <rect x="46" y="25" width="28" height="3.2" rx="1.6" fill="${fill(p, 'sepia')}"/>
       <rect x="46" y="32.4" width="22" height="2.8" rx="1.4" fill="${fill(p, 'sepia')}"/>
       <rect x="46" y="39.2" width="25" height="2.8" rx="1.4" fill="${fill(p, 'sepia')}"/>
       <rect x="25" y="51" width="49" height="2.8" rx="1.4" fill="${fill(p, 'sepia')}"/>
     </g>`,
    // the marker, put down on the tray
    `<rect x="40" y="67.4" width="17" height="3.6" rx="1.8"
           fill="${HUE.pink}" fill-opacity="0.6"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="90" rx="31" ry="3.8"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------- run-for-student-government */
// posters, a speech, and every vote counts — the ballot box, with one more
// vote going into the slot

function runForStudentGovernment(p) {
  const top = 48, bot = 87;

  const body = [
    // the folded slip, tipped over and halfway in
    `<g transform="rotate(-15 52 28)">
       <rect x="37" y="8" width="30" height="40" rx="1.4" fill="${fill(p, 'cream')}"/>
     </g>`,
    // the box, with the shade gathering at its foot
    `<g opacity="0.8"><path d="M 18 ${top} L 82 ${top} L 78.5 ${bot} L 21.5 ${bot} Z"
              fill="${fill(p, 'green')}"/>
        <path d="M 19.5 ${top + 19} L 80.5 ${top + 19} L 78.5 ${bot} L 21.5 ${bot} Z"
              fill="url(#${p}shade)"/></g>`,
    // the lid
    `<rect x="13.5" y="41.5" width="73" height="9.4" rx="2.4" fill="${fill(p, 'green')}"
           opacity="0.86"/>`,
  ];

  const detail = [
    // the slot
    `<rect x="35" y="44.2" width="30" height="4" rx="2"
           fill="${HUE.sepia}" fill-opacity="0.44"/>`,
    // the mark somebody made on the slip
    `<g transform="rotate(-15 52 28)">
       <path d="M 44 28.5 L 49.6 35.5 L 61 19.5" fill="none" stroke="${HUE.pink}"
             stroke-opacity="0.72" stroke-width="3.6"
             stroke-linecap="round" stroke-linejoin="round"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="90" rx="32" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------- robot-competition */
// it worked in the lab, will it work on stage — the robot itself, wheels and
// all, waiting to be switched on

function robotCompetition(p) {
  const body = [
    // aerial
    `<g><rect x="48.4" y="11" width="3.2" height="12" rx="1.6" fill="${fill(p, 'gold')}"/>
        <circle cx="50" cy="9.2" r="4.9" fill="${fill(p, 'pink', true)}"/></g>`,
    // head and neck
    `<g><rect x="44.8" y="43" width="10.4" height="9" rx="2" fill="${fill(p, 'gold')}"/>
        <rect x="30" y="20" width="40" height="26" rx="6" fill="${fill(p, 'paper')}"/></g>`,
    // wheels
    `<g fill="${fill(p, 'gold')}">
       <circle cx="35" cy="82.5" r="7.8"/><circle cx="65" cy="82.5" r="7.8"/>
     </g>`,
    // arms
    `<g fill="${fill(p, 'blue')}">
       <path d="M 28 55 L 29 61.6 L 14.6 68.4 L 12.2 62.6 Z"/>
       <path d="M 72 55 L 71 61.6 L 85.4 68.4 L 87.8 62.6 Z"/>
     </g>`,
    // the chassis, with the chest panel left as bare paper
    `<g><rect x="26" y="50" width="48" height="30" rx="5" fill="${fill(p, 'cream')}"/>
        <path fill-rule="evenodd" d="${window_(26, 50, 48, 30, 39, 57, 22, 16)}"
              fill="${fill(p, 'blue')}"/></g>`,
  ];

  const detail = [
    // eyes: hollows of the head's own pigment, never a drawn line
    `<g>
       <ellipse cx="40.4" cy="31.5" rx="4.8" ry="3.9" fill="${HUE.blue}" fill-opacity="0.6"/>
       <ellipse cx="59.6" cy="31.5" rx="4.8" ry="3.9" fill="${HUE.blue}" fill-opacity="0.6"/>
       <rect x="44" y="38.4" width="12" height="2.7" rx="1.35"
             fill="${HUE.sepia}" fill-opacity="0.42"/>
     </g>`,
    // the dial on the chest, and a bolt either side
    `<g><circle cx="50" cy="65" r="4.6" fill="${HUE.pink}" fill-opacity="0.5"/>
        <circle cx="31.5" cy="55" r="2.1" fill="${HUE.gold}" fill-opacity="0.5"/>
        <circle cx="68.5" cy="55" r="2.1" fill="${HUE.gold}" fill-opacity="0.5"/></g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="89" rx="29" ry="3.8"
               fill="${fill(p, 'blue')}" opacity="0.3"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'startup-pitch': startupPitch,
  'student-film': studentFilm,
  'teach-a-workshop': teachAWorkshop,
  'run-for-student-government': runForStudentGovernment,
  'robot-competition': robotCompetition,
};
