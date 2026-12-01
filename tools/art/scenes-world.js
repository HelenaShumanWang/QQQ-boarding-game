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

// a person seen from the front: head, and shoulders running off the bottom
function person(p, cx, cy, r, hue, foot) {
  const sw = r * 1.8, top = cy + r * 0.95;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill(p, hue, true)}"/>`
    + `<path d="M ${(cx - sw).toFixed(2)} ${foot}`
    + ` C ${(cx - sw).toFixed(2)} ${(top + r * 0.35).toFixed(2)}`
    + ` ${(cx - r).toFixed(2)} ${top.toFixed(2)} ${cx} ${top.toFixed(2)}`
    + ` C ${(cx + r).toFixed(2)} ${top.toFixed(2)}`
    + ` ${(cx + sw).toFixed(2)} ${(top + r * 0.35).toFixed(2)} ${(cx + sw).toFixed(2)} ${foot} Z"`
    + ` fill="${fill(p, hue)}"/>`;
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
// AI Homework: the assignment, and the glass held over it

function aiBoom(p) {
  const LC = [66, 61], LR = 20;

  const body = [
    `<g transform="rotate(-5 42 48)">
       <rect x="15" y="10" width="52" height="75" rx="2" fill="${fill(p, 'cream')}"/>
       <rect x="15" y="10" width="52" height="75" rx="2" fill="${fill(p, 'paper')}"/>
     </g>`,
    `<circle cx="${LC[0]}" cy="${LC[1]}" r="${LR - 3.2}" fill="${fill(p, 'blue', true)}"
             opacity="0.42"/>`,
    `<g><rect x="80.8" y="69.5" width="7.4" height="20" rx="3.6"
              transform="rotate(-45 84.5 79.5)" fill="${fill(p, 'gold')}"/>
        <path fill-rule="evenodd" d="${ring(LC[0], LC[1], LR, LR - 3.4)}"
              fill="${fill(p, 'gold')}"/></g>`,
  ];

  const detail = [
    `<g transform="rotate(-5 42 48)" opacity="0.8">
       ${line(p, 23, 21, 34, 2.8)}${line(p, 23, 29, 26)}
       ${line(p, 23, 36, 30)}${line(p, 23, 43, 19)}
     </g>`,
    `<g clip-path="url(#${p}glass)" opacity="0.9">
       ${line(p, 52, 52, 29, 4.4)}${line(p, 52, 63, 21, 4.4)}
       ${spark(p, 73, 72, 5.4, 'purple')}
     </g>`,
    `<g opacity="0.85">${spark(p, 24, 16, 5.4, 'purple')}${spark(p, 34, 8, 3.4, 'purple')}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="46" cy="92" rx="33" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
    extraDefs: `<clipPath id="${p}glass">
        <circle cx="${LC[0]}" cy="${LC[1]}" r="${LR - 3.4}"/></clipPath>`,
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
// everyone goes home and the dorm goes quiet: one window still lit

function covid(p) {
  const body = [
    `<g><rect x="15" y="11" width="70" height="76" rx="2.5" fill="${fill(p, 'gold')}"/>
        <rect x="15" y="11" width="70" height="76" rx="2.5" fill="${fill(p, 'gold')}"/>
        <rect x="8" y="85" width="84" height="8" rx="2.5" fill="${fill(p, 'gold')}"/>
        <rect x="8" y="85" width="84" height="8" rx="2.5" fill="${fill(p, 'gold')}"/></g>`,
    `<rect x="21" y="17" width="58" height="62" rx="1.5" fill="url(#${p}sun)"/>`,
    `<g opacity="0.58">${person(p, 39, 54, 8.4, 'purple', 79)}</g>`,
    `<g><rect x="47.6" y="17" width="4.8" height="62" fill="${fill(p, 'gold')}"/>
        <rect x="21" y="43.6" width="58" height="4.8" fill="${fill(p, 'gold')}"/></g>`,
    `<g opacity="0.9">
       <path d="M 21 17 H 40 C 37 29 32 37 22 41 Z" fill="${fill(p, 'pink')}"/>
       <path d="M 79 17 H 60 C 63 29 68 37 78 41 Z" fill="${fill(p, 'pink')}"/>
     </g>`,
  ];

  const detail = [
    `<g><path d="M 61 68 h 13 l -1.8 11 h -9.4 Z" fill="${fill(p, 'sepia')}" opacity="0.7"/>
        <ellipse cx="63" cy="63" rx="5" ry="3.4" transform="rotate(-26 63 63)"
                 fill="${fill(p, 'green')}"/>
        <ellipse cx="72" cy="62" rx="4.6" ry="3.2" transform="rotate(24 72 62)"
                 fill="${fill(p, 'green')}"/>
        <ellipse cx="67.5" cy="58" rx="3.6" ry="4.4" fill="${fill(p, 'green')}"/></g>`,
  ];

  return {
    body, detail,
    shadow: `<rect x="3" y="3" width="94" height="94" rx="12"
               fill="${fill(p, 'purple')}" opacity="0.19"/>`,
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
