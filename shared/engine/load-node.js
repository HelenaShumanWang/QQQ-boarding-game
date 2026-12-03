/** Reading the data files from disk, for the server, the tests and the simulator. */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildData } from './data.js';

const here = dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = join(here, '..', '..', 'data');

/** @returns {import('./data.js').GameData} */
export function loadData(dir = DATA_DIR) {
  const read = (name) => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
  return buildData({
    experience: read('experience-cards'),
    projects: read('project-cards'),
    world: read('changing-world-cards'),
    settings: read('settings'),
  });
}
