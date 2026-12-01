/**
 * The three scenes the technique was chosen on, kept as the reference for
 * every scene written after them. If a new drawing looks out of place, look
 * at these: this is what the house style is.
 */

import { HUE, fill, qpoint, scallops } from './watercolour.js';

/* ------------------------------------------------------------- the subjects */

// A closed book lying flat: coloured board on top, cream fore-edge below it.
function book(p, x, y, w, h, hue, rot) {
  // the fore-edge is left as bare paper rather than painted over: a hole in
  // the cover wash, with a cream wash laid underneath it
  const px = x + 6.5, py = y + h * 0.54, pw = w - 7.4, ph = h * 0.3;
  const cover = `M ${x} ${y} h ${w} v ${h} h ${-w} Z`
    + ` M ${px.toFixed(2)} ${py.toFixed(2)} h ${pw.toFixed(2)} v ${ph.toFixed(2)} h ${(-pw).toFixed(2)} Z`;
  return `<g transform="rotate(${rot} ${(x + w / 2).toFixed(1)} ${(y + h / 2).toFixed(1)})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${fill(p, 'cream')}"/>
    <path fill-rule="evenodd" d="${cover}" fill="${fill(p, hue)}"/>
  </g>`;
}

function thesis(p) {
  const body = [
    book(p, 9, 70, 78, 15, 'green', -2.4),
    book(p, 24, 56.5, 58, 14, 'purple', 2.4),
    book(p, 14, 44, 70, 13.5, 'blue', -1.4),
    // the bound thesis itself, set down on top of the pile, loose sheets under it
    `<g><g transform="rotate(-13 50 29)">
         <rect x="28" y="15" width="46" height="24" rx="1.4" fill="${fill(p, 'cream')}"/>
       </g>
       <g transform="rotate(-7 50 29)">
         <rect x="25" y="16.5" width="50" height="25" rx="1.8" fill="${fill(p, 'paper')}"/>
         <rect x="25" y="16.5" width="8" height="25" rx="1.6" fill="${fill(p, 'gold')}"/>
       </g></g>`,
  ];
  const detail = [
    // lines of type, a warm pale brown and no darker
    `<g transform="rotate(-7 50 29)" opacity="0.8">
       <rect x="38" y="21.5" width="30" height="2.3" rx="1.15" fill="${fill(p, 'sepia')}"/>
       <rect x="38" y="27.4" width="22" height="1.8" rx="0.9" fill="${fill(p, 'sepia')}"/>
       <rect x="38" y="32" width="26" height="1.8" rx="0.9" fill="${fill(p, 'sepia')}"/>
       <rect x="38" y="36.6" width="15" height="1.8" rx="0.9" fill="${fill(p, 'sepia')}"/>
     </g>`,
  ];
  return {
    body, detail,
    shadow: `<ellipse cx="49" cy="88" rx="38" ry="4.2"
               fill="${fill(p, 'gold')}" opacity="0.45"/>`,
  };
}

// a theatre mask: wide at the brow, tapering to the chin
function face(cx, cy, w, h) {
  const l = cx - w / 2, r = cx + w / 2;
  return `M ${l} ${cy - h * 0.16}`
    + ` C ${l} ${cy - h * 0.56} ${cx - w * 0.33} ${cy - h * 0.52} ${cx} ${cy - h * 0.52}`
    + ` C ${cx + w * 0.33} ${cy - h * 0.52} ${r} ${cy - h * 0.56} ${r} ${cy - h * 0.16}`
    + ` C ${r} ${cy + h * 0.24} ${cx + w * 0.27} ${cy + h * 0.5} ${cx} ${cy + h * 0.5}`
    + ` C ${cx - w * 0.27} ${cy + h * 0.5} ${l} ${cy + h * 0.24} ${l} ${cy - h * 0.16} Z`;
}

function masks(p) {
  const S = [68, 51], SW = 37, SH = 46, SR = 11;   // sad, behind
  const H = [34, 47], HW = 41, HH = 50, HR = -9;   // happy, in front

  const body = [
    `<g transform="rotate(${SR} ${S[0]} ${S[1]})">
       <path d="${face(S[0], S[1], SW, SH)}" fill="${fill(p, 'blue', true)}"/>
     </g>`,
    `<g transform="rotate(${HR} ${H[0]} ${H[1]})">
       <path d="${face(H[0], H[1], HW, HH)}" fill="${fill(p, 'gold', true)}"/>
     </g>`,
  ];

  // the hollows: darker tones of each mask's own pigment, never a drawn line
  const feat = (c, hue, k) => {
    const d = (x, y) => [c[0] + x * k, c[1] + y * k];
    const e1 = d(-7.2, -5.6), e2 = d(7.2, -5.6);
    return `
      <ellipse cx="${e1[0].toFixed(2)}" cy="${e1[1].toFixed(2)}"
               rx="${(4.4 * k).toFixed(2)}" ry="${(2.9 * k).toFixed(2)}"
               transform="rotate(-11 ${e1[0].toFixed(2)} ${e1[1].toFixed(2)})"
               fill="${HUE[hue]}" fill-opacity="0.66"/>
      <ellipse cx="${e2[0].toFixed(2)}" cy="${e2[1].toFixed(2)}"
               rx="${(4.4 * k).toFixed(2)}" ry="${(2.9 * k).toFixed(2)}"
               transform="rotate(11 ${e2[0].toFixed(2)} ${e2[1].toFixed(2)})"
               fill="${HUE[hue]}" fill-opacity="0.66"/>`;
  };

  const brow = (c, hue, k, lift, tilt) => {
    const arc = (sx) => {
      const x0 = c[0] + sx * 12.4 * k, y0 = c[1] + (lift + sx * tilt) * k;
      const x1 = c[0] + sx * 2.6 * k,  y1 = c[1] + (lift - sx * tilt) * k;
      const cxm = c[0] + sx * 7.5 * k, cym = c[1] + (lift - 3.4) * k;
      return `<path d="M ${x0.toFixed(2)} ${y0.toFixed(2)}
                       Q ${cxm.toFixed(2)} ${cym.toFixed(2)} ${x1.toFixed(2)} ${y1.toFixed(2)}
                       Q ${cxm.toFixed(2)} ${(cym + 2.1 * k).toFixed(2)} ${x0.toFixed(2)} ${(y0 + 1.6 * k).toFixed(2)} Z"
                    fill="${HUE[hue]}" fill-opacity="0.5"/>`;
    };
    return arc(-1) + arc(1);
  };

  const sadFeat = `<g transform="rotate(${SR} ${S[0]} ${S[1]})" opacity="0.92">
      ${feat(S, 'blue', 1)}
      ${brow(S, 'blue', 1, -11.6, -1.2)}
      <path d="M ${S[0] - 8} ${S[1] + 13.5} Q ${S[0]} ${S[1] + 4.6} ${S[0] + 8} ${S[1] + 13.5}
               Q ${S[0]} ${S[1] + 9.2} ${S[0] - 8} ${S[1] + 13.5} Z"
            fill="${HUE.blue}" fill-opacity="0.7"/>
    </g>`;

  const hapFeat = `<g transform="rotate(${HR} ${H[0]} ${H[1]})" opacity="0.92">
      ${feat(H, 'gold', 1.08)}
      ${brow(H, 'gold', 1.08, -13.2, 1.4)}
      <path d="M ${H[0] - 9.6} ${H[1] + 5} Q ${H[0]} ${H[1] + 18.4} ${H[0] + 9.6} ${H[1] + 5}
               Q ${H[0]} ${H[1] + 11.4} ${H[0] - 9.6} ${H[1] + 5} Z"
            fill="${HUE.gold}" fill-opacity="0.84"/>
    </g>`;

  return {
    body, detail: [sadFeat, hapFeat],
    shadow: `<ellipse cx="51" cy="78" rx="28" ry="3.8"
               fill="${fill(p, 'pink')}" opacity="0.3"/>`,
  };
}

function bunting(p, p0, p1, p2, n, hues) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(qpoint(p0, p1, p2, i / n));
  let out = `<path d="M ${p0[0]} ${p0[1]} Q ${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}"
               fill="none" stroke="${HUE.gold}" stroke-opacity="0.45" stroke-width="0.9"
               stroke-linecap="round"/>`;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + 7.4;
    out += `<path d="M ${a[0].toFixed(2)} ${a[1].toFixed(2)} L ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
        +  ` L ${mx.toFixed(2)} ${my.toFixed(2)} Z" fill="${fill(p, hues[i % hues.length])}"/>`;
  }
  return out;
}

function festival(p) {
  const peak = [38, 25];
  const baseL = 5, baseR = 71, baseY = 54, nStripe = 8;

  const canopy = `M ${peak[0]} ${peak[1]} L ${baseR} ${baseY}`
    + scallops(baseR, baseL, 7, 2.5)
    + ` L ${peak[0]} ${peak[1]} Z`;

  let stripes = '';
  const stripeHue = ['pink', 'paper', 'green', 'paper', 'pink', 'paper', 'blue', 'paper'];
  for (let i = 0; i < nStripe; i++) {
    const xa = baseL + (baseR - baseL) * (i / nStripe);
    const xb = baseL + (baseR - baseL) * ((i + 1) / nStripe);
    stripes += `<path d="M ${peak[0]} ${peak[1] - 1} L ${xa.toFixed(2)} ${baseY + 4}`
      + ` L ${xb.toFixed(2)} ${baseY + 4} Z" fill="${fill(p, stripeHue[i])}"/>`;
  }

  const sunC = [80, 18], sunR = 9;
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.22;
    const c = Math.cos(a), s = Math.sin(a), n = [-s, c];
    const x0 = sunC[0] + c * 10.8, y0 = sunC[1] + s * 10.8;
    const x1 = sunC[0] + c * 15.4, y1 = sunC[1] + s * 15.4;
    return `<path d="M ${(x0 + n[0] * 2.2).toFixed(2)} ${(y0 + n[1] * 2.2).toFixed(2)}`
      + ` L ${(x0 - n[0] * 2.2).toFixed(2)} ${(y0 - n[1] * 2.2).toFixed(2)}`
      + ` L ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${fill(p, 'gold')}"/>`;
  }).join('');

  const body = [
    // grass, two washes run together rather than one lozenge
    `<g><ellipse cx="36" cy="87" rx="31" ry="4.6" fill="${fill(p, 'green')}" opacity="0.8"/>
        <ellipse cx="58" cy="85.6" rx="18" ry="3.4" fill="${fill(p, 'green')}" opacity="0.6"/></g>`,
    `<circle cx="${sunC[0]}" cy="${sunC[1]}" r="${sunR}" fill="url(#${p}sun)"/>`,
    // tent walls, with the shade gathering at their foot
    `<g><path d="M 13 53 L 67 53 L 63.5 86 L 16.5 86 Z" fill="${fill(p, 'paper')}"/>
        <path d="M 14.3 66 L 65.8 66 L 63.5 86 L 16.5 86 Z" fill="url(#${p}shade)"/></g>`,
    `<path d="M 31 86 C 31 68 33.6 60.5 39.5 60.5 C 45.4 60.5 48 68 48 86 Z"
           fill="${fill(p, 'blue')}" opacity="0.85"/>`,
    `<g><path d="${canopy}" fill="${fill(p, 'paper')}"/>
        <g clip-path="url(#${p}canopy)">${stripes}</g></g>`,
  ];

  const detail = [
    rays,
    `<g><rect x="37.2" y="14.6" width="1.7" height="11" rx="0.85" fill="${fill(p, 'gold')}"/>
        <circle cx="38" cy="14" r="2.1" fill="${fill(p, 'gold')}"/></g>`,
    bunting(p, [3, 11], [19, 29], [38, 15.5], 5, ['pink', 'green', 'blue', 'purple', 'gold']),
    bunting(p, [38, 15.5], [53, 29], [66, 20], 4, ['green', 'purple', 'pink', 'blue']),
  ];

  return {
    body, detail, shadow: null,
    extraDefs: `<clipPath id="${p}canopy"><path d="${canopy}"/></clipPath>`,
  };
}

/* ------------------------------------------------------------------- export */

export const REFERENCE = { thesis, masks, festival };
