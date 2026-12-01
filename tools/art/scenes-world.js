/**
 * 3Q card art — the "world" batch: the changing-world cards that are played
 * for the whole table. Painted in the ragged watercolour technique, same hand
 * as scenes-reference.js: a handful of pale washes, no outline, no black, one
 * object per card so it still reads in a player's hand at thumbnail size.
 */

import { fill, HUE, qpoint } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

// A 3Q card seen face on: a cream wash with a coloured frame laid over it and
// a hole cut for the panel, the same way the reference cuts a fore-edge out of
// a book cover rather than painting the pale part on top.
function card(p, cx, cy, w, h, hue, rot) {
  const b = Math.min(w, h) * 0.17;
  const x = cx - w / 2, y = cy - h / 2;
  const frame = `M ${x} ${y} h ${w} v ${h} h ${-w} Z`
    + ` M ${(x + b).toFixed(2)} ${(y + b).toFixed(2)} h ${(w - 2 * b).toFixed(2)}`
    + ` v ${(h - 2 * b).toFixed(2)} h ${(2 * b - w).toFixed(2)} Z`;
  return `<g transform="rotate(${rot} ${cx} ${cy})">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.6" fill="${fill(p, 'cream')}"/>
      <path fill-rule="evenodd" d="${frame}" fill="${fill(p, hue)}"/>
    </g>`;
}

// a line of type: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.2) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${(h / 2).toFixed(2)}"`
    + ` fill="${fill(p, 'sepia')}"/>`;
}

// four-pointed sparkle
function spark(p, cx, cy, s, hue = 'gold') {
  const k = s * 0.4;
  return `<path d="M ${cx} ${(cy - s).toFixed(2)}`
    + ` Q ${(cx + k).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + s).toFixed(2)} ${cy}`
    + ` Q ${(cx + k).toFixed(2)} ${(cy + k).toFixed(2)} ${cx} ${(cy + s).toFixed(2)}`
    + ` Q ${(cx - k).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - s).toFixed(2)} ${cy}`
    + ` Q ${(cx - k).toFixed(2)} ${(cy - k).toFixed(2)} ${cx} ${(cy - s).toFixed(2)} Z"`
    + ` fill="${fill(p, hue)}"/>`;
}

// an annulus, for a lens rim or the ring inside a seal; use fill-rule evenodd
function ring(cx, cy, ro, ri) {
  const o = (r) => `M ${(cx - r).toFixed(2)} ${cy} a ${r} ${r} 0 1 0 ${(r * 2).toFixed(2)} 0`
    + ` a ${r} ${r} 0 1 0 ${(-r * 2).toFixed(2)} 0 Z`;
  return o(ro) + o(ri);
}

// a stroke of pigment laid along a curve: fat at the middle, dry at both ends
function swoosh(p, a, c, b, w, hue) {
  return `<path d="M ${a[0]} ${a[1]} Q ${c[0]} ${c[1]} ${b[0]} ${b[1]}`
    + ` Q ${c[0]} ${(c[1] + w).toFixed(2)} ${a[0]} ${a[1]} Z" fill="${fill(p, hue)}"/>`;
}

// the head on the end of such a stroke, pointing the way the curve is going
function head(p, at, from, s, hue) {
  const dx = at[0] - from[0], dy = at[1] - from[1];
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const q = (f, g) => `${(at[0] + ux * f + nx * g).toFixed(2)} ${(at[1] + uy * f + ny * g).toFixed(2)}`;
  return `<path d="M ${q(s * 0.8, 0)} L ${q(-s * 0.6, s * 0.78)} L ${q(-s * 0.2, 0)}`
    + ` L ${q(-s * 0.6, -s * 0.78)} Z" fill="${fill(p, hue)}"/>`;
}

// bunting hung on a curve, the way the festival hangs it
function bunting(p, p0, p1, p2, n, hues) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(qpoint(p0, p1, p2, i / n));
  let out = `<path d="M ${p0[0]} ${p0[1]} Q ${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}"
      fill="none" stroke="${HUE.gold}" stroke-opacity="0.45" stroke-width="0.9"
      stroke-linecap="round"/>`;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 7.2;
    out += `<path d="M ${a[0].toFixed(2)} ${a[1].toFixed(2)} L ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
      + ` L ${mx.toFixed(2)} ${my.toFixed(2)} Z" fill="${fill(p, hues[i % hues.length])}"/>`;
  }
  return out;
}

// a stone column: pale shaft, with the capital and base a shade warmer
function column(p, cx, top, bot, w, capW, capH) {
  const sx = cx - w / 2, cxw = cx - capW / 2;
  return `<g>
      <rect x="${sx.toFixed(2)}" y="${(top + capH * 0.6).toFixed(2)}" width="${w}"
            height="${(bot - top - capH * 1.2).toFixed(2)}" fill="${fill(p, 'paper')}"/>
      <rect x="${cxw.toFixed(2)}" y="${top}" width="${capW}" height="${capH}" rx="1.4"
            fill="${fill(p, 'gold')}"/>
      <rect x="${cxw.toFixed(2)}" y="${(bot - capH).toFixed(2)}" width="${capW}" height="${capH}"
            rx="1.4" fill="${fill(p, 'gold')}"/>
    </g>`;
}

// the scalloped edge of a wax seal
function rosette(cx, cy, r, n) {
  const k = (r * 0.3).toFixed(2);
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const x = (cx + Math.cos(a) * r).toFixed(2), y = (cy + Math.sin(a) * r).toFixed(2);
    d += i === 0 ? `M ${x} ${y}` : ` A ${k} ${k} 0 0 1 ${x} ${y}`;
  }
  return d + ' Z';
}

/* ------------------------------------------------------------- trade-day */
// Career Fair: two cards going opposite ways across the table

function tradeDay(p) {
  const A = [30, 61], B = [70, 57];

  const body = [
    card(p, A[0], A[1], 40, 50, 'blue', -14),
    card(p, B[0], B[1], 40, 50, 'pink', 13),
  ];

  const arcA = [11, 33], arcC = [50, 1], arcB = [89, 29];
  const detail = [
    `<g opacity="0.95">
       ${swoosh(p, arcA, arcC, arcB, 10, 'gold')}
       ${head(p, arcB, arcC, 8.4, 'gold')}
       ${head(p, arcA, arcC, 8.4, 'gold')}
     </g>`,
    `<g transform="rotate(-14 ${A[0]} ${A[1]})" opacity="0.72">
       ${line(p, 18, 52, 23)}${line(p, 18, 60, 17)}${line(p, 18, 68, 20)}
     </g>`,
    `<g transform="rotate(13 ${B[0]} ${B[1]})" opacity="0.72">
       ${line(p, 58, 48, 23)}${line(p, 58, 56, 17)}${line(p, 58, 64, 20)}
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="92" rx="37" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ---------------------------------------------------------------- ai-boom */
// AI Homework: the assignment with a machine's mark stamped in the middle of
// it — a chip, legs and all, its traces run up into your own lines

function aiBoom(p) {
  const R = 'rotate(-5 46 50)';
  const CX = 50, CY = 60, S = 16;
  const d = (v) => v.toFixed(2);

  const sheet = `<g transform="${R}">
      <rect x="19" y="10" width="58" height="78" rx="2" fill="${fill(p, 'cream')}"/>
      <rect x="19" y="10" width="58" height="78" rx="2" fill="${fill(p, 'paper')}"/>
    </g>`;

  // the legs, laid down first so they come out from under the chip
  const legs = [-1, 0, 1].map((i) => {
    const y = d(CY + i * 11 - 3.1);
    return `<rect x="${d(CX - S - 7.4)}" y="${y}" width="10.4" height="6.2" rx="1.9"/>`
      + `<rect x="${d(CX + S - 3)}" y="${y}" width="10.4" height="6.2" rx="1.9"/>`;
  }).join('');

  // the chip itself: a frame of wash with the die cut out of the middle, so
  // the page shows through it the way the fore-edge does on the reference
  const chip = `M ${d(CX - S)} ${d(CY - S)} h ${d(S * 2)} v ${d(S * 2)} h ${d(-S * 2)} Z`
    + ` M ${d(CX - 6.8)} ${d(CY - 6.8)} h 13.6 v 13.6 h -13.6 Z`;

  const body = [
    sheet,
    `<g transform="${R}" fill="${fill(p, 'gold')}">${legs}</g>`,
    `<g transform="${R}"><path fill-rule="evenodd" d="${chip}"
         fill="${fill(p, 'purple')}"/></g>`,
  ];

  const detail = [
    `<g transform="${R}" opacity="0.8">
       ${line(p, 26, 17, 40, 2.8)}${line(p, 26, 25, 31)}${line(p, 26, 33, 35)}
       ${line(p, 26, 80, 22)}
     </g>`,
    // the traces, coming off the top of the chip and running into the writing
    `<g transform="${R}" opacity="0.8">
       <rect x="42.6" y="36" width="2.8" height="9" rx="1.4" fill="${fill(p, 'gold')}"/>
       <circle cx="44" cy="36.5" r="2.9" fill="${fill(p, 'gold')}"/>
       <rect x="56.6" y="38" width="2.8" height="7" rx="1.4" fill="${fill(p, 'gold')}"/>
       <circle cx="58" cy="38.5" r="2.6" fill="${fill(p, 'gold')}"/>
       ${spark(p, CX, CY, 5.2, 'purple')}
     </g>`,
    `<g opacity="0.85">${spark(p, 85, 19, 5.4, 'purple')}${spark(p, 92, 9, 3.4, 'purple')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="46" cy="93" rx="33" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------------ ai-advances */
// everything on the board became last year, so the board gets swept

function aiAdvances(p) {
  const CX = 38, CY = 40, T = -34;

  let bristle = '';
  for (let i = -2; i <= 2; i++) {
    const a = CX + i * 4.4, b = CX + i * 6.6;
    bristle += `<path d="M ${(a - 1.3).toFixed(2)} ${CY + 24} L ${(a + 1.3).toFixed(2)} ${CY + 24}`
      + ` L ${(b + 1.7).toFixed(2)} ${CY + 44} L ${(b - 1.7).toFixed(2)} ${CY + 44} Z"`
      + ` fill="${fill(p, 'sepia')}"/>`;
  }

  const body = [
    `<g transform="rotate(${T} ${CX} ${CY})">
       <rect x="${CX - 3.3}" y="${CY - 26}" width="6.6" height="48" rx="3.2"
             fill="${fill(p, 'gold')}"/>
       <rect x="${CX - 3.3}" y="${CY - 26}" width="6.6" height="48" rx="3.2"
             fill="${fill(p, 'sepia')}" opacity="0.4"/>
       <path d="M ${CX - 6.5} ${CY + 19} L ${CX + 6.5} ${CY + 19} L ${CX + 13.5} ${CY + 45}
                Q ${CX} ${CY + 49} ${CX - 13.5} ${CY + 45} Z" fill="${fill(p, 'gold')}"/>
       <rect x="${CX - 8}" y="${CY + 15}" width="16" height="7.5" rx="2.4"
             fill="${fill(p, 'gold')}"/>
     </g>`,
    // the unfinished projects, going over the side
    `<g><g transform="rotate(-30 78 45)">
          <rect x="69" y="38.5" width="18" height="13" rx="1.4" fill="${fill(p, 'pink')}"/>
        </g>
        <g transform="rotate(14 91 60)">
          <rect x="83.5" y="54.5" width="15" height="11" rx="1.3" fill="${fill(p, 'blue')}"/>
        </g>
        <g transform="rotate(-16 85 25)">
          <rect x="78.5" y="20" width="13" height="10" rx="1.2" fill="${fill(p, 'purple')}"/>
        </g></g>`,
  ];

  const detail = [
    `<g transform="rotate(${T} ${CX} ${CY})" opacity="0.42">${bristle}</g>`,
    `<g opacity="0.85">${spark(p, 66, 11, 6)}${spark(p, 55, 22, 3.4)}${spark(p, 77, 6, 3)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="55" cy="92" rx="36" ry="4.2"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* ------------------------------------------------------------------ covid */
// everyone goes home and the dorm goes quiet: the mask, hung up by its loops,
// pale and soft and nobody wearing it

function covid(p) {
  // the loops, laid down first so they go behind the mask
  const loops = `<g fill="${fill(p, 'blue')}">
      <path d="M 26 28 C 5 33 3 64 26 70 L 26 64.5 C 11 59 12 40 26 34 Z"/>
      <path d="M 74 28 C 95 33 97 64 74 70 L 74 64.5 C 89 59 88 40 74 34 Z"/>
    </g>`;

  const mask = `<path d="M 26 27 C 40 23 60 23 74 27 C 77.5 28 79 31 79 35 L 79 59
      C 79 64 77 67 73 68.5 C 60 73.5 40 73.5 27 68.5 C 23 67 21 64 21 59 L 21 35
      C 21 31 22.5 28 26 27 Z" fill="${fill(p, 'blue', true)}"/>`;

  const body = [loops, mask];

  // the pleats: the mask's own pigment, gathered, never a drawn line
  const pleat = (y) => `<path d="M 24 ${y} Q 50 ${y + 4.4} 76 ${y}
      L 76 ${y + 3.6} Q 50 ${y + 8} 24 ${y + 3.6} Z"
      fill="${HUE.blue}" fill-opacity="0.26"/>`;

  const detail = [
    `<g>${pleat(41)}${pleat(54)}</g>`,
    // the light on it, the way the light sits on the reference masks
    `<ellipse cx="38" cy="36" rx="12" ry="5.4" transform="rotate(-9 38 36)"
              fill="${HUE.cream}" fill-opacity="0.34"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="80" rx="27" ry="3.8"
               fill="${fill(p, 'purple')}" opacity="0.26"/>`,
  };
}

/* ------------------------------------------------------------- greek-life */
// recruitment: the house with its columns, dressed for rush

function greekLife(p) {
  const body = [
    `<g><rect x="9" y="84" width="82" height="8.5" rx="1.6" fill="${fill(p, 'gold')}"/>
        <rect x="15" y="76" width="70" height="9" rx="1.6" fill="${fill(p, 'paper')}"/></g>`,
    column(p, 69, 30, 77, 15, 23, 6),
    column(p, 32, 23, 84, 23, 33, 8.5),
  ];

  const detail = [
    bunting(p, [7, 22], [38, 0], [77, 14], 5,
            ['pink', 'green', 'blue', 'purple', 'gold']),
    `<g opacity="0.44">
       <rect x="24.6" y="31" width="2.8" height="44" rx="1.4" fill="${fill(p, 'gold')}"/>
       <rect x="30.6" y="31" width="2.8" height="44" rx="1.4" fill="${fill(p, 'gold')}"/>
       <rect x="36.6" y="31" width="2.8" height="44" rx="1.4" fill="${fill(p, 'gold')}"/>
       <rect x="65.4" y="36" width="2.3" height="34" rx="1.15" fill="${fill(p, 'gold')}"/>
       <rect x="70.4" y="36" width="2.3" height="34" rx="1.15" fill="${fill(p, 'gold')}"/>
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="48" cy="95" rx="41" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* --------------------------------------------------------- patent-acquired */
// somebody else filed it first: the paper comes back stamped

function patentAcquired(p) {
  const S = [67, 61], SR = 17;

  const body = [
    `<g transform="rotate(-3 48 50)">
       <rect x="9" y="19" width="79" height="60" rx="2" fill="${fill(p, 'cream')}"/>
       <rect x="9" y="19" width="79" height="60" rx="2" fill="${fill(p, 'paper')}"/>
       <rect x="9" y="19" width="11" height="60" rx="2" fill="${fill(p, 'gold')}"/>
     </g>`,
    `<g><path d="M 60 66 L 69 66 L 66 94 L 60.5 88 L 55 92 Z" fill="${fill(p, 'pink')}"/>
        <path d="M 70 66 L 78 66 L 83 92 L 76 89 L 71.5 94 Z" fill="${fill(p, 'pink')}"/></g>`,
    `<path d="${rosette(S[0], S[1], SR, 11)}" fill="${fill(p, 'pink', true)}"/>`,
  ];

  const detail = [
    `<g transform="rotate(-3 48 50)" opacity="0.78">
       ${line(p, 27, 28, 46, 3)}${line(p, 27, 37, 36)}
       ${line(p, 27, 45, 24)}${line(p, 27, 53, 18)}
     </g>`,
    `<g opacity="0.75">
       <path fill-rule="evenodd" d="${ring(S[0], S[1], 11, 8)}" fill="${HUE.pink}"
             fill-opacity="0.55"/>
       ${spark(p, S[0], S[1], 6, 'gold')}
     </g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="48" cy="90" rx="36" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.38"/>`,
  };
}

/* ------------------------------------------------------------------ export */

export const SCENES = {
  'trade-day': tradeDay,
  'ai-boom': aiBoom,
  'ai-advances': aiAdvances,
  'covid': covid,
  'greek-life': greekLife,
  'patent-acquired': patentAcquired,
};
