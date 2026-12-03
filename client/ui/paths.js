/**
 * Where the pictures and the data files live.
 *
 * Served by `node server/index.js` they sit at the root, which is the
 * default. Published as a private page on claude.ai they sit beside the page
 * instead, so that copy sets `__3Q_BASE` before the modules load and
 * everything else carries on unchanged.
 */

const base = String(globalThis.__3Q_BASE ?? '/').replace(/\/*$/, '/');

/** A picture from Kate's art folder, by file name. */
export function art(name) {
  return `${base}art/${name}`;
}

/** The folder holding the card text, the numbers and the settings. */
export const DATA_BASE = `${base}data`;

/** The star token, which several places need. */
export const STAR = art('star.webp');
