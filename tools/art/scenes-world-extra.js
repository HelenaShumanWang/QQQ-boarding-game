/**
 * The two Changing World cards the app does not run yet.
 *
 * Specialization and PhD Defense both need a Changing World card that stays
 * on the table and collects cards across turns, which is a board element the
 * engine has no idea about. They are in Kate's doc and they belong in a
 * printed set, because a person at a table can simply follow the rule.
 * These drawings exist so the print sheet can carry all nine.
 */

import { HUE, fill } from './watercolour.js';

/** A card lying at an angle, the way one dealt onto the table lies. */
function laidCard(p, x, y, w, h, hue, rot) {
  return `<g transform="rotate(${rot} ${(x + w / 2).toFixed(1)} ${(y + h / 2).toFixed(1)})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${fill(p, 'cream')}"/>
    <rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h * 0.34}" rx="1.5" fill="${fill(p, hue)}"/>
  </g>`;
}

/* Two cards of the same subject put down together, and the gold that comes
   of matching them. Not a medal: this is about the pair, not the prize. */
function specialization(p) {
  return {
    shadow: `<ellipse cx="50" cy="83" rx="31" ry="5" fill="${fill(p, 'gold')}" opacity="0.3"/>`,
    body: [
      laidCard(p, 14, 30, 34, 48, 'green', -7),
      laidCard(p, 52, 30, 34, 48, 'green', 7),
      `<path d="M 50 12 l 3.6 7.6 8.2 1.1 -6 5.8 1.5 8.2 -7.3 -4 -7.3 4 1.5 -8.2 -6 -5.8 8.2 -1.1 Z"
             fill="${fill(p, 'gold', true)}"/>`,
    ],
    detail: [
      `<g fill="${HUE.sepia}" opacity="0.4">
         <rect x="20" y="52" width="22" height="2.2" rx="1.1"/>
         <rect x="20" y="58" width="16" height="2.2" rx="1.1"/>
         <rect x="58" y="52" width="22" height="2.2" rx="1.1"/>
         <rect x="58" y="58" width="16" height="2.2" rx="1.1"/>
       </g>`,
    ],
  };
}

/* The cap on top of the finished thing. Senior Thesis is already a stack of
   books, so this one is the moment it is defended rather than the paper. */
function phdDefense(p) {
  return {
    shadow: `<ellipse cx="50" cy="84" rx="28" ry="5" fill="${fill(p, 'purple')}" opacity="0.26"/>`,
    body: [
      // the bound thesis
      `<rect x="26" y="60" width="48" height="9" rx="2" fill="${fill(p, 'purple')}"/>
       <rect x="29" y="51" width="42" height="9" rx="2" fill="${fill(p, 'cream')}"/>
       <rect x="31" y="53.5" width="38" height="4" rx="2" fill="${fill(p, 'paper')}"/>`,
      // the mortarboard: a flat square seen from a low angle, on its skull cap
      `<path d="M 50 20 L 84 32 L 50 44 L 16 32 Z" fill="${fill(p, 'purple', true)}"/>`,
      `<path d="M 36 37 q 14 8 28 0 v 8 q -14 7 -28 0 z" fill="${fill(p, 'purple')}"/>`,
      // the tassel, hanging off the right corner
      `<path d="M 84 32 q 4 10 1 17" fill="none" stroke="${HUE.gold}" stroke-opacity="0.55"
             stroke-width="2.2" stroke-linecap="round"/>
       <ellipse cx="85" cy="53" rx="3.6" ry="5.4" fill="${fill(p, 'gold')}"/>`,
    ],
    detail: [
      `<circle cx="50" cy="31" r="2.6" fill="${HUE.gold}" opacity="0.5"/>`,
    ],
  };
}

export const SCENES = { specialization: specialization, 'phd-defense': phdDefense };
