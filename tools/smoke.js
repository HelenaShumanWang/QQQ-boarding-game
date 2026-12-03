#!/usr/bin/env node
/**
 * Start the server, check that the things a player needs actually come back,
 * and stop it again.
 *
 * The tests cover the rules. They cannot tell you that a file moved, that the
 * database schema will not open, or that the page no longer reaches the art,
 * which are the faults most likely to slip through unnoticed and the first
 * thing anybody would hit on a fresh clone.
 *
 *   node tools/smoke.js
 *
 * Exits non zero on the first failure, and says what it asked for.
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.SMOKE_PORT ?? 3457);
const BASE = `http://127.0.0.1:${PORT}`;
const PASSWORD = 'smoke-test-password';

const scratch = mkdtempSync(join(tmpdir(), '3q-smoke-'));
const server = spawn(process.execPath, [join(ROOT, 'server', 'index.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: String(PORT),
    HOST: '127.0.0.1',
    PLAYTEST_PASSWORD: PASSWORD,
    PLAYTEST_DB: join(scratch, 'playtest.db'),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverSaid = '';
server.stdout.on('data', (chunk) => { serverSaid += chunk; });
server.stderr.on('data', (chunk) => { serverSaid += chunk; });

let failures = 0;

function report(ok, what, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${what}${detail ? `  ${detail}` : ''}`);
}

/** Wait for the server to start answering, or give up. */
async function waitForIt(seconds = 20) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((done) => { setTimeout(done, 250); });
  }
  return false;
}

async function expect(path, { status = 200, type, contains, options } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, options);
  } catch (err) {
    report(false, path, `the request itself failed: ${err.message}`);
    return null;
  }
  if (res.status !== status) {
    report(false, path, `wanted ${status}, got ${res.status}`);
    return null;
  }
  const body = await res.text();
  if (type && !(res.headers.get('content-type') ?? '').includes(type)) {
    report(false, path, `wanted ${type}, got ${res.headers.get('content-type')}`);
    return null;
  }
  if (contains && !body.includes(contains)) {
    report(false, path, `the answer did not mention ${JSON.stringify(contains)}`);
    return null;
  }
  report(true, path);
  return body;
}

async function run() {
  console.log(`Starting the server on ${PORT} with a throwaway database.\n`);
  if (!await waitForIt()) {
    console.error('The server never started answering. It said:\n' + serverSaid);
    return 1;
  }

  console.log('The pages and the files they need');
  await expect('/', { type: 'text/html', contains: 't-table' });
  await expect('/logs', { type: 'text/html' });
  await expect('/style.css', { type: 'text/css' });
  await expect('/app.js', { type: 'javascript' });
  // The browser loads the very same engine the server runs. If this one moves,
  // the app breaks in a way no test here would notice.
  await expect('/shared/engine/game.js', { type: 'javascript', contains: 'applyAction' });
  await expect('/data/experience-cards.json', { type: 'json', contains: 'Social Sciences' });
  await expect('/art/board.webp', { type: 'image/webp' });
  await expect('/art/manifest.json', { type: 'json', contains: 'pips' });

  console.log('\nSigning in');
  const body = await expect('/api/login', {
    type: 'json',
    contains: 'token',
    options: {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'tester1', password: PASSWORD }),
    },
  });
  const token = body ? JSON.parse(body).token : null;
  report(Boolean(token), 'a token came back');

  await expect('/api/login', {
    status: 401,
    options: {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'tester1', password: 'not the password' }),
    },
  });

  console.log('\nThe playtest log');
  await expect('/api/logs/summary', { status: 401 });
  if (token) {
    await expect('/api/logs/summary', {
      type: 'json',
      contains: 'games',
      options: { headers: { authorization: `Bearer ${token}` } },
    });
    await expect('/api/logs.csv?table=games', {
      type: 'text/csv',
      options: { headers: { authorization: `Bearer ${token}` } },
    });
  }

  console.log('\nNothing outside the repo is served');
  await expect('/../server/auth.js', { status: 404 });
  await expect('/playtest.db', { status: 404 });

  return failures;
}

let code = 1;
try {
  code = await run();
} catch (err) {
  console.error('The smoke test itself fell over:', err);
  code = 1;
} finally {
  server.kill('SIGINT');
  await new Promise((done) => { setTimeout(done, 500); });
  server.kill('SIGKILL');
  rmSync(scratch, { recursive: true, force: true });
}

console.log(code === 0
  ? '\nEverything a player needs came back.'
  : `\n${code} check${code === 1 ? '' : 's'} failed.`);
process.exit(code === 0 ? 0 : 1);
