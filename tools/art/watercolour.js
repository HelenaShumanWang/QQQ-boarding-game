// 3Q card illustrations — watercolour technique "ragged".
//
// Flat pale washes are drawn as simple shapes, then every group is pushed
// through feTurbulence + feDisplacementMap twice: once at low frequency so the
// outline wanders the way a wet edge wanders, once at high frequency so it
// nibbles the way paper tooth bites the last of the pigment. The displaced
// alpha is then eroded and the band left over is darkened and blurred back in,
// which is the rim of pigment that pools where a wash stops drying.
// No outlines, no black, nothing opaque.

export const TECHNIQUE =
  'Flat pale washes cut twice by a turbulence displacement map — a slow wander then a fine paper-tooth nibble — with pigment pooled into a darker rim where each wash stops.';

/* ------------------------------------------------------------------ palette */

export const HUE = {
  cream:  '#fdf6ec',
  paper:  '#f9f0d4',
  green:  '#6fae6a',
  blue:   '#3f9cbb',
  purple: '#8268b8',
  pink:   '#e4727c',
  gold:   '#c89b54',
  sepia:  '#7a5f46',
  brown:  '#3b2f2a',
};

// how dilute each pigment is kept; Kate's art never goes near full strength
const STRENGTH = {
  cream: 0.82, paper: 0.80, green: 0.58, blue: 0.55,
  purple: 0.50, pink: 0.56, gold: 0.62, sepia: 0.50, brown: 0.24,
};

let SERIAL = 0;

/* ------------------------------------------------------------------- blocks */

// A wash gradient: the same pigment laid unevenly, thin at one corner and
// pooled towards the other, which is what gives a flat shape its life.
function gradients(p) {
  return Object.keys(HUE).map((k) => {
    const c = HUE[k], a = STRENGTH[k];
    return `<linearGradient id="${p}${k}" x1="0.05" y1="0" x2="0.9" y2="1">`
      + `<stop offset="0" stop-color="${c}" stop-opacity="${(a * 0.52).toFixed(3)}"/>`
      + `<stop offset="0.34" stop-color="${c}" stop-opacity="${(a * 1.02).toFixed(3)}"/>`
      + `<stop offset="0.62" stop-color="${c}" stop-opacity="${(a * 0.64).toFixed(3)}"/>`
      + `<stop offset="1" stop-color="${c}" stop-opacity="${(a * 0.98).toFixed(3)}"/>`
      + `</linearGradient>`
      + `<radialGradient id="${p}${k}-r" cx="0.36" cy="0.3" r="0.8">`
      + `<stop offset="0" stop-color="${c}" stop-opacity="${(a * 0.46).toFixed(3)}"/>`
      + `<stop offset="0.58" stop-color="${c}" stop-opacity="${(a * 0.84).toFixed(3)}"/>`
      + `<stop offset="1" stop-color="${c}" stop-opacity="${(a * 1.12).toFixed(3)}"/>`
      + `</radialGradient>`;
  }).join('')
  + `<linearGradient id="${p}shade" x1="0" y1="0" x2="0.1" y2="1">`
  + `<stop offset="0" stop-color="${HUE.gold}" stop-opacity="0"/>`
  + `<stop offset="1" stop-color="${HUE.gold}" stop-opacity="0.3"/>`
  + `</linearGradient>`
  + `<radialGradient id="${p}sun" cx="0.38" cy="0.32" r="0.82">`
  + `<stop offset="0" stop-color="#f4dca8" stop-opacity="0.72"/>`
  + `<stop offset="0.55" stop-color="#e3bd79" stop-opacity="0.78"/>`
  + `<stop offset="1" stop-color="${HUE.gold}" stop-opacity="0.86"/>`
  + `</radialGradient>`;
}

// The technique itself.
//   scale / scale2  how far the wash edge wanders, slow then fine (user units)
//   rim             width of the pigment band pooled at the edge; 0 = none
function washFilter(p, name, { freq = 0.028, oct = 3, seed = 3,
                               scale = 5.0, scale2 = 1.5, freq2 = 0.17,
                               rim = 1.35, rimBlur = 0.4, rimA = 0.9,
                               soft = 0.2, grain = 1 } = {}) {
  const rimStep = rim > 0 ? `
    <feMorphology in="W" operator="erode" radius="${rim}" result="CORE"/>
    <feComposite in="W" in2="CORE" operator="out" result="BAND"/>
    <feColorMatrix in="BAND" type="matrix" result="BANDD" values="
      0.56 0 0 0 0
      0 0.48 0 0 0
      0 0 0.37 0 0
      0 0 0 ${rimA} 0"/>
    <feGaussianBlur in="BANDD" stdDeviation="${rimBlur}" result="BANDS"/>
    <feComposite in="BANDS" in2="W" operator="in" result="RIM"/>` : '';

  const grainStep = grain > 0 ? `
    <feTurbulence type="fractalNoise" baseFrequency="0.13" numOctaves="4"
                  seed="${seed + 11}" result="G"/>
    <feColorMatrix in="G" type="matrix" result="GA" values="
      0 0 0 0 0.44
      0 0 0 0 0.35
      0 0 0 0 0.26
      ${(0.62 * grain).toFixed(3)} 0 0 0 ${(-0.27 * grain).toFixed(3)}"/>
    <feComposite in="GA" in2="W" operator="in" result="GRAIN"/>` : '';

  return `<filter id="${p}${name}" x="-34%" y="-34%" width="168%" height="168%"
            color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${freq} ${(freq * 1.3).toFixed(4)}"
                  numOctaves="${oct}" seed="${seed}" result="N1"/>
    <feDisplacementMap in="SourceGraphic" in2="N1" scale="${scale}"
                       xChannelSelector="R" yChannelSelector="G" result="D1"/>
    <feTurbulence type="fractalNoise" baseFrequency="${freq2}" numOctaves="2"
                  seed="${seed + 5}" result="N2"/>
    <feDisplacementMap in="D1" in2="N2" scale="${scale2}"
                       xChannelSelector="G" yChannelSelector="B" result="D2"/>
    <feGaussianBlur in="D2" stdDeviation="${soft}" result="W"/>
    ${rimStep}${grainStep}
    <feMerge>
      <feMergeNode in="W"/>
      ${grain > 0 ? '<feMergeNode in="GRAIN"/>' : ''}
      ${rim > 0 ? '<feMergeNode in="RIM"/>' : ''}
    </feMerge>
  </filter>`;
}

function filters(p) {
  return [
    washFilter(p, 'w0', { seed: 4,  scale: 5.0 }),
    washFilter(p, 'w1', { seed: 19, scale: 4.2, freq: 0.033 }),
    washFilter(p, 'w2', { seed: 31, scale: 5.6, freq: 0.024 }),
    washFilter(p, 'w3', { seed: 47, scale: 3.8, freq: 0.038, rim: 1.2 }),
    // small marks: still ragged, but only a hairline of pooled pigment or they
    // fill in solid
    washFilter(p, 'd0', { seed: 58, scale: 2.2, scale2: 1.0, freq: 0.05,
                          rim: 0.45, rimBlur: 0.3, rimA: 0.8, soft: 0.15, grain: 0.5 }),
    washFilter(p, 'd1', { seed: 71, scale: 1.6, scale2: 0.8, freq: 0.07,
                          rim: 0.35, rimBlur: 0.26, rimA: 0.7, soft: 0.13, grain: 0.4 }),
    // the colour that creeps out past the drawing into the paper
    `<filter id="${p}halo" x="-45%" y="-45%" width="190%" height="190%"
             color-interpolation-filters="sRGB">
       <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="3"
                     seed="88" result="N"/>
       <feDisplacementMap in="SourceGraphic" in2="N" scale="9"
                          xChannelSelector="R" yChannelSelector="G" result="D"/>
       <feGaussianBlur in="D" stdDeviation="3.2"/>
     </filter>`,
  ].join('');
}

export const fill = (p, k, radial) => `url(#${p}${k}${radial ? '-r' : ''})`;

/* ------------------------------------------------------- geometry helpers */

export function qpoint(p0, p1, p2, t) {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
          u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
}

// scalloped edge, walked right to left, bulging downwards
export function scallops(x1, x0, n, depth) {
  const dx = (x1 - x0) / n;
  let d = '';
  for (let i = 0; i < n; i++) d += ` q ${(-dx / 2).toFixed(2)} ${depth} ${(-dx).toFixed(2)} 0`;
  return d;
}


/* ------------------------------------------------------------------- paint */

/**
 * Put a scene through the technique.
 *
 * A scene is a function of one argument, the prefix that keeps this card's
 * gradient and filter ids from colliding with another card's on the same
 * page. It returns:
 *
 *   body      groups of wash, each run through a different ragged filter
 *   detail    small marks, run through the gentler ones or they fill in
 *   shadow    an optional soft wash under everything
 *   extraDefs any gradient of its own
 *
 * @param {(prefix: string) => {body: string[], detail?: string[], shadow?: string, extraDefs?: string}} scene
 * @param {string} [title] for the accessible name
 */
export function paint(scene, title = '') {
  const p = `rg${++SERIAL}-`;
  const s = scene(p);

  const washed = s.body
    .map((g, i) => `<g filter="url(#${p}w${i % 4})">${g}</g>`)
    .join('');
  const marks = (s.detail || [])
    .map((g, i) => `<g filter="url(#${p}d${i % 2})">${g}</g>`)
    .join('');
  // the pigment that creeps out past the drawing into the paper
  const halo = `<g filter="url(#${p}halo)" opacity="0.18">${s.body.join('')}</g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"`
    + ` role="img" aria-label="${title}"><title>${title}</title>`
    + `<defs>${gradients(p)}${filters(p)}${s.extraDefs || ''}</defs>`
    + (s.shadow ? `<g filter="url(#${p}w2)">${s.shadow}</g>` : '')
    + halo + washed + marks
    + `</svg>\n`;
}
