/**
 * A small seeded random number generator.
 *
 * Every shuffle and every deal in 3Q comes through here, so a game is fully
 * described by its seed plus the list of actions taken. That is what lets the
 * simulator replay a real game, and what lets a playtest log be reproduced
 * exactly when somebody asks "how did that end up happening".
 */

/** @typedef {{ s: number }} Rng */

/**
 * Turn any text into a starting state, so seeds can be words like "lab-7".
 * @param {string|number} seed
 * @returns {Rng}
 */
export function makeRng(seed) {
  let h = 2166136261 >>> 0;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return { s: h || 1 };
}

/**
 * Next value in [0, 1). Mulberry32: short, fast, and good enough for cards.
 * @param {Rng} rng
 */
export function next(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * A whole number from 0 up to but not including `max`.
 * @param {Rng} rng
 * @param {number} max
 */
export function nextInt(rng, max) {
  return Math.floor(next(rng) * max);
}

/**
 * Fisher and Yates, in place, driven by the seeded stream.
 * @template T
 * @param {Rng} rng
 * @param {T[]} items
 * @returns {T[]} the same array, shuffled
 */
export function shuffle(rng, items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = nextInt(rng, i + 1);
    const swap = items[i];
    items[i] = items[j];
    items[j] = swap;
  }
  return items;
}

/**
 * One item, chosen evenly.
 * @template T
 * @param {Rng} rng
 * @param {T[]} items
 * @returns {T}
 */
export function pick(rng, items) {
  return items[nextInt(rng, items.length)];
}
