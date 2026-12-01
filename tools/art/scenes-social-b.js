/**
 * 3Q card art — the "social B" batch: the small hours, and the conversations
 * that go with them. Painted in the ragged watercolour technique, same hand
 * as scenes-reference.js: a handful of pale washes, nothing outlined, nothing
 * black, bare paper left as a hole cut in a wash rather than painted over,
 * and one object per card so the thing still reads in a player's hand.
 *
 *   late-night-dorm-convo  the bunks, both of you still awake under the moon
 *   late-night-chat        two mugs gone cold over your friend's drawing
 *   infodump               the talk running away uphill, bubble after bubble
 *   slept-through-class    the alarm clock, ringing to nobody
 *   roommate-conflict      your door, both your names still taped up on it
 *   go-through-a-breakup   the heart, torn down the middle
 */

import { fill, HUE } from './watercolour.js';

/* ------------------------------------------------------------ small bodies */

const n = (v) => Number(v).toFixed(2);

// a rounded rectangle as a path, so it can be the outside — or the cut-out
// hole — of an evenodd wash the way the reference books are built
function rrect(x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  return `M ${n(x + k)} ${n(y)} h ${n(w - 2 * k)} a ${n(k)} ${n(k)} 0 0 1 ${n(k)} ${n(k)}`
    + ` v ${n(h - 2 * k)} a ${n(k)} ${n(k)} 0 0 1 ${n(-k)} ${n(k)}`
    + ` h ${n(-(w - 2 * k))} a ${n(k)} ${n(k)} 0 0 1 ${n(-k)} ${n(-k)}`
    + ` v ${n(-(h - 2 * k))} a ${n(k)} ${n(k)} 0 0 1 ${n(k)} ${n(-k)} Z`;
}

// a disc as a path, so a second one laid inside it cuts a hole
const disc = (cx, cy, r) => `M ${n(cx - r)} ${n(cy)} a ${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0`
  + ` a ${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0 Z`;

// a crescent: half a circle out, then a lazier arc back, which leaves a lune
// about a third of r thick at the waist — thin enough to be a moon, fat
// enough that the displacement does not eat it
function crescent(cx, cy, r) {
  const back = n(r * 1.42);
  return `M ${n(cx)} ${n(cy - r)} A ${n(r)} ${n(r)} 0 0 1 ${n(cx)} ${n(cy + r)}`
    + ` A ${back} ${back} 0 0 0 ${n(cx)} ${n(cy - r)} Z`;
}

// a four-pointed spark, kept fat at the waist so the filters leave it be
function spark(p, cx, cy, r, hue = 'gold', k = 0.26) {
  const w = r * k;
  const d = `M ${n(cx)} ${n(cy - r)} Q ${n(cx + w)} ${n(cy - w)} ${n(cx + r)} ${n(cy)}`
    + ` Q ${n(cx + w)} ${n(cy + w)} ${n(cx)} ${n(cy + r)}`
    + ` Q ${n(cx - w)} ${n(cy + w)} ${n(cx - r)} ${n(cy)}`
    + ` Q ${n(cx - w)} ${n(cy - w)} ${n(cx)} ${n(cy - r)} Z`;
  return `<path d="${d}" fill="${fill(p, hue)}"/>`;
}

// a band of ring, thrown off a bell
function arcMark(cx, cy, r, a0, a1, w) {
  const P = (rr, a) => `${n(cx + Math.cos(a) * rr)} ${n(cy + Math.sin(a) * rr)}`;
  return `M ${P(r, a0)} A ${n(r)} ${n(r)} 0 0 1 ${P(r, a1)}`
    + ` L ${P(r - w, a1)} A ${n(r - w)} ${n(r - w)} 0 0 0 ${P(r - w, a0)} Z`;
}

// a line of talk: a warm pale bar, never a drawn letter
function line(p, x, y, w, h = 2.3) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"`
    + ` rx="${n(h / 2)}" fill="${fill(p, 'sepia')}"/>`;
}

// a speech bubble: one oval wash with a wedge of a tail run back into it
function bubble(p, cx, cy, rx, ry, hue, tip, radial = false) {
  const f = fill(p, hue, radial);
  let out = `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}"/>`;
  if (tip) {
    const a = Math.atan2((tip[1] - cy) / ry, (tip[0] - cx) / rx);
    const P = (t) => `${n(cx + Math.cos(t) * rx * 0.95)} ${n(cy + Math.sin(t) * ry * 0.95)}`;
    out += `<path d="M ${P(a - 0.5)} L ${n(tip[0])} ${n(tip[1])} L ${P(a + 0.32)} Z" fill="${f}"/>`;
  }
  return out;
}

// a mug: a tapered body with the ring of a handle set behind it
function mug(p, cx, top, w, h, hue, flip = 1) {
  const a = w / 2, b = (w / 2) * 0.82;
  const body = `M ${n(cx - a)} ${n(top)} L ${n(cx + a)} ${n(top)}`
    + ` L ${n(cx + b)} ${n(top + h * 0.72)} Q ${n(cx + b)} ${n(top + h)} ${n(cx + b * 0.56)} ${n(top + h)}`
    + ` L ${n(cx - b * 0.56)} ${n(top + h)} Q ${n(cx - b)} ${n(top + h)} ${n(cx - b)} ${n(top + h * 0.72)} Z`;
  const hx = cx + flip * a * 0.9, hy = top + h * 0.44;
  const ro = h * 0.32, ri = h * 0.16;
  return `<path fill-rule="evenodd" d="${disc(hx, hy, ro)}${disc(hx, hy, ri)}" fill="${fill(p, hue)}"/>`
    + `<path d="${body}" fill="${fill(p, hue, true)}"/>`;
}

/* --------------------------------------------------- late-night-dorm-convo */
// the bunks seen from the side: a pale wooden frame, a bed made up on each
// deck, a head on each pillow and the moon up in the corner. Both of you are
// still awake and that is the whole card.

function lateNightDormConvo(p) {
  const L = 15, R = 78, W = R - L, post = 5.4;

  const frame = `<path d="${rrect(L, 15, post, 78, 2.2)}${rrect(R - post, 15, post, 78, 2.2)}`
    + `${rrect(L, 15, W, 5, 2)}${rrect(L, 52, W, 5, 2)}${rrect(L, 85, W, 5, 2)}"`
    + ` fill="${fill(p, 'gold')}"/>`;

  // one made bed: mattress, pillow at one end with a head on it, and the
  // mound of a blanket pulled up over the shoulder. side = +1 puts the
  // pillow at the left.
  const deck = (yTop, hue, side) => {
    const px = side > 0 ? L + 5 : R - 21;
    const hx = px + 8;                      // the head, in the middle of it
    const hy = yTop - 3.6;
    const bx0 = side > 0 ? hx + 4 : L + 3;
    const bx1 = side > 0 ? R - 4 : hx - 4;
    const blanket = `M ${n(bx0)} ${n(yTop + 4)}`
      + ` C ${n(bx0 + 5)} ${n(yTop - 10)} ${n(bx1 - 10)} ${n(yTop - 10)} ${n(bx1)} ${n(yTop + 4)} Z`;
    // hair: half the head's disc, laid over the back of it
    const hair = `M ${n(hx - 5.3)} ${n(hy + 0.6)} A 5.3 5.3 0 0 1 ${n(hx + 5.3)} ${n(hy + 0.6)} Z`;
    return `<g><path d="${rrect(L + 3, yTop, W - 6, 11, 3.4)}" fill="${fill(p, 'paper')}"/>`
      + `<path d="${rrect(px, yTop - 5.5, 16, 9, 4)}" fill="${fill(p, 'cream')}"/>`
      + `<circle cx="${n(hx)}" cy="${n(hy)}" r="5.3" fill="${fill(p, 'pink', true)}"/>`
      + `<path d="${hair}" fill="${HUE.sepia}" fill-opacity="0.42"/>`
      + `<path d="${blanket}" fill="${fill(p, hue, true)}"/></g>`;
  };

  const body = [
    frame,
    deck(41, 'purple', 1),
    deck(74, 'green', -1),
    `<path d="${crescent(88, 13, 7.6)}" fill="${fill(p, 'gold', true)}"/>`,
  ];

  const detail = [
    `<g>${spark(p, 68, 8, 3.8)}${spark(p, 94, 31, 3.1)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="46" cy="95" rx="34" ry="3.6"
               fill="${fill(p, 'gold')}" opacity="0.42"/>`,
  };
}

/* --------------------------------------------------------- late-night-chat */
// two mugs gone cold, and the notebook your friend has been drawing their
// project in open flat between you. The moon says what time it is.

function lateNightChat(p) {
  // the notebook, laid open on the table: one cream wash with the gutter and
  // the drawing put in over it
  const book = `<g transform="rotate(-3 50 75)">
      <path d="${rrect(16, 64, 68, 23, 2.6)}" fill="${fill(p, 'cream')}"/>
    </g>`;

  const page = `<g transform="rotate(-3 50 75)">
      <rect x="48.6" y="65.5" width="2.8" height="20" rx="1.4" fill="${fill(p, 'sepia')}"/>
      <circle cx="31" cy="73" r="5.2" fill="${fill(p, 'green')}"/>
      <rect x="22" y="81" width="18" height="2.6" rx="1.3" fill="${fill(p, 'blue')}"/>
      ${line(p, 58, 70, 19)}
      ${line(p, 58, 76, 14)}
      ${line(p, 58, 81.5, 17)}
    </g>`;

  const body = [
    book,
    mug(p, 30, 39, 27, 30, 'pink', -1),
    mug(p, 71, 44, 23, 26, 'blue', 1),
    `<path d="${crescent(13, 16, 7.4)}" fill="${fill(p, 'gold', true)}"/>`,
  ];

  const detail = [
    page,
    `<g>${spark(p, 30, 11, 3.8)}${spark(p, 50, 20, 3)}</g>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="90" rx="36" ry="4"
               fill="${fill(p, 'gold')}" opacity="0.38"/>`,
  };
}

/* ----------------------------------------------------------------- infodump */
// the talk getting away from them: one bubble, then a bigger one, then one
// that fills the card, with sparks coming off the top of it

function infodump(p) {
  const body = [
    bubble(p, 62, 31, 29, 21.5, 'gold', [38, 53], true),
    bubble(p, 33, 57, 14, 11, 'pink', [22, 69]),
    bubble(p, 16, 79, 8.4, 6.8, 'green', [8, 93]),
  ];

  const detail = [
    `<g opacity="0.85">${line(p, 45, 19.5, 31)}${line(p, 42, 27.5, 36)}`
      + `${line(p, 46, 35.5, 29)}${line(p, 52, 43, 18)}</g>`,
    `<g>${spark(p, 91, 11, 7)}${spark(p, 26, 29, 5.6)}${spark(p, 87, 57, 4.6)}</g>`,
  ];

  return { body, detail, shadow: null };
}

/* ------------------------------------------------------- slept-through-class */
// the alarm clock going off to an empty room: two bells, a dial with the
// paper left bare inside the rim, and the ring coming off both sides

function sleptThroughClass(p) {
  const bells = `<path d="${disc(26, 30, 11.6)}${disc(74, 30, 11.6)}`
    + `${rrect(42.5, 17.5, 15, 8, 3.4)}" fill="${fill(p, 'gold')}"/>`;

  const feet = `<g>
      <g transform="rotate(-24 26 84)"><path d="${rrect(20, 78, 12, 10, 3.4)}"
         fill="${fill(p, 'gold')}"/></g>
      <g transform="rotate(24 74 84)"><path d="${rrect(68, 78, 12, 10, 3.4)}"
         fill="${fill(p, 'gold')}"/></g>
    </g>`;

  // the dial: a cream wash with the blue rim laid over it and the middle cut
  // out, so the face stays bare paper the way the book fore-edge does
  const dial = `<g>
      <circle cx="50" cy="56" r="24.5" fill="${fill(p, 'cream')}"/>
      <path fill-rule="evenodd" d="${disc(50, 56, 30)}${disc(50, 56, 23.5)}"
            fill="${fill(p, 'blue')}"/>
    </g>`;

  const hands = `<g>
      <rect x="48.3" y="36" width="3.4" height="21" rx="1.7" fill="${fill(p, 'sepia')}"/>
      <g transform="rotate(116 50 56)">
        <rect x="48.1" y="41" width="3.8" height="16" rx="1.9" fill="${fill(p, 'sepia')}"/>
      </g>
      <circle cx="50" cy="56" r="2.8" fill="${HUE.sepia}" fill-opacity="0.5"/>
    </g>`;

  const ring = `<g>
      <path d="${arcMark(26, 30, 17, Math.PI * 1.06, Math.PI * 1.4, 2.8)}" fill="${fill(p, 'gold')}"/>
      <path d="${arcMark(26, 30, 23.5, Math.PI * 1.1, Math.PI * 1.36, 2.6)}" fill="${fill(p, 'gold')}"/>
      <path d="${arcMark(74, 30, 17, -Math.PI * 0.4, -Math.PI * 0.06, 2.8)}" fill="${fill(p, 'gold')}"/>
      <path d="${arcMark(74, 30, 23.5, -Math.PI * 0.36, -Math.PI * 0.1, 2.6)}" fill="${fill(p, 'gold')}"/>
    </g>`;

  return {
    body: [`<g>${bells}${feet}</g>`, dial],
    detail: [hands, ring],
    shadow: `<ellipse cx="50" cy="91" rx="33" ry="4.8"
               fill="${fill(p, 'purple')}" opacity="0.3"/>`,
  };
}

/* -------------------------------------------------------- roommate-conflict */
// the door of the room the two of you share, with both your names still taped
// up on it, the one card overlapping the other. Nobody has moved out.

function roommateConflict(p) {
  const X = 16, Y = 5, W = 68, H = 89;

  // the slab, with the two panels sunk into it: a second pass of the same
  // pigment, which is all a recess ever is in watercolour
  const slab = `<g>
      <path d="${rrect(X, Y, W, H, 3)}" fill="${fill(p, 'gold')}"/>
      <path d="${rrect(29, 13, 42, 22, 2.4)}${rrect(29, 71, 42, 17, 2.4)}"
            fill="${fill(p, 'gold')}" opacity="0.62"/>
    </g>`;

  const tag = (x, y, rot, hue) => `<g transform="rotate(${rot} ${n(x + 16)} ${n(y + 7.5)})">
      <path d="${rrect(x, y, 32, 15, 2.8)}" fill="${fill(p, hue)}"/></g>`;

  const body = [
    slab,
    `<g>${tag(21, 41, -4, 'pink')}${tag(35, 53.5, 3, 'blue')}</g>`,
    `<circle cx="76" cy="53" r="5.4" fill="${fill(p, 'green')}"/>`,
  ];

  const detail = [
    // a name on each, written the way every line of type in the set is
    `<g opacity="0.72">
       <g transform="rotate(-4 37 48.5)">${line(p, 26, 47, 22, 3)}</g>
       <g transform="rotate(3 51 61)">${line(p, 40, 59.6, 22, 3)}</g>
     </g>`,
    // the light caught on the knob
    `<ellipse cx="74.2" cy="51.2" rx="2.2" ry="1.6" transform="rotate(-34 74.2 51.2)"
              fill="${HUE.cream}" fill-opacity="0.42"/>`,
  ];

  return {
    body, detail,
    shadow: `<ellipse cx="50" cy="96" rx="34" ry="3.2"
               fill="${fill(p, 'gold')}" opacity="0.4"/>`,
  };
}

/* ------------------------------------------------------ go-through-a-breakup */
// one heart, torn down the middle, the two halves tipped apart from the point
// where they still touch

function heartHalf(zig) {
  return `M 50 80 C 22 60 14 44 14 35 C 14 23.5 28 19 37 25`
    + ` C 42.5 28.5 47.8 31.5 50 36 `
    + zig.map(([x, y]) => `L ${n(x)} ${n(y)}`).join(' ') + ' Z';
}

function goThroughABreakup(p) {
  const left = heartHalf([[45, 44], [52, 53], [44.5, 62], [51, 70], [46, 76], [50, 80]]);
  const right = heartHalf([[46, 45], [53, 54], [45.5, 63], [52, 71], [47, 77], [50, 80]]);

  const body = [
    `<g transform="rotate(-6 50 80) translate(-1.6 0)">
       <path d="${left}" fill="${fill(p, 'pink')}"/>
     </g>`,
    `<g transform="rotate(7 50 80) translate(1.6 0)">
       <g transform="translate(100 0) scale(-1 1)">
         <path d="${right}" fill="${fill(p, 'pink', true)}"/>
       </g>
     </g>`,
  ];

  return {
    body,
    shadow: `<ellipse cx="50" cy="88" rx="21" ry="3.2"
               fill="${fill(p, 'pink')}" opacity="0.26"/>`,
  };
}

/* ------------------------------------------------------------------- export */

export const SCENES = {
  'late-night-dorm-convo': lateNightDormConvo,
  'late-night-chat': lateNightChat,
  'infodump': infodump,
  'slept-through-class': sleptThroughClass,
  'roommate-conflict': roommateConflict,
  'go-through-a-breakup': goThroughABreakup,
};
