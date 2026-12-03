#!/usr/bin/env node
/**
 * Write the build date into the menu footer.
 *
 * It cannot be stamped during the build. CI rebuilds artifact/index.html and
 * fails when it differs from the committed copy, so a build that read the
 * clock would turn the repo red the next morning for no reason. The date is
 * therefore ordinary text in client/index.html, this writes it, and the two
 * build scripts only copy it along with everything else.
 *
 *   node tools/stamp-build.js              today
 *   node tools/stamp-build.js 2026-12-02   a day you name
 *
 * Run it, then build, then deploy.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Both places the date is written, because the two targets build their menu
 * differently: the server serves the page's own template, while the published
 * website and the page on claude.ai share artifact/app.js, which makes the
 * menu in script. Each file is stamped in place so that each one still reads
 * as what it is.
 */
const PLACES = [
  { file: join(ROOT, 'client', 'index.html'), mark: /(<span class="build">Built )([^<]*)(<\/span>)/g },
  { file: join(ROOT, 'artifact', 'app.js'), mark: /(el\('span', 'build', 'Built )([^']*)(')/g },
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const given = process.argv[2];
if (given !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(given)) {
  console.error(`not a date I can read: ${given}. Write it as 2026-12-02, or leave it out for today.`);
  process.exit(1);
}
// Noon, so that a time zone cannot push the date onto the day before.
const when = given ? new Date(`${given}T12:00:00Z`) : new Date();
if (Number.isNaN(when.getTime())) {
  console.error(`not a day on the calendar: ${given}`);
  process.exit(1);
}
const date = `${when.getUTCDate()} ${MONTHS[when.getUTCMonth()]} ${when.getUTCFullYear()}`;

let changed = 0;
for (const { file, mark } of PLACES) {
  const text = readFileSync(file, 'utf8');
  const found = [...text.matchAll(mark)];
  if (found.length !== 1) {
    throw new Error(`${file} has ${found.length} build lines to stamp, expected exactly 1`);
  }
  const was = found[0][2];
  if (was === date) {
    console.log(`${file}  already Built ${date}`);
    continue;
  }
  writeFileSync(file, text.replace(mark, `$1${date}$3`));
  console.log(`${file}  Built ${was}  ->  Built ${date}`);
  changed += 1;
}
if (changed > 0) {
  console.log('now rebuild: node tools/build-site.js && node tools/build-artifact.js');
}
