/**
 * Serving the app itself.
 *
 * There is no build step anywhere in this project, so the browser reads the
 * very same files the server reads: the engine out of shared/, the numbers out
 * of data/, Kate's art out of client/art. Only those three folders are ever
 * reachable. Everything else in the repo, the playtest database included,
 * stays off the wire.
 */

import { createReadStream, promises as fsp } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The repo root, worked out from this file so it does not matter where you start the server. */
export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

const CLIENT = join(ROOT, 'client');
const SHARED = join(ROOT, 'shared');
const DATA = join(ROOT, 'data');

/**
 * The only folders a browser may read from. Checking against these rather than
 * against the repo root is deliberate: a path that climbs out of client/ with
 * dot dot would still sit inside the repo, and we do not want anyone pulling
 * server/auth.js or playtest.db down the wire.
 */
const OPEN_FOLDERS = [CLIENT, SHARED, DATA];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.map': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

/** Art never changes without its file name changing, so it can sit in the cache. */
const ART_CACHE = 'public, max-age=31536000, immutable';

/**
 * Turn a request path into a file on disk, or null when it points somewhere
 * it has no business pointing.
 *
 * @param {string} pathname the path part of the request, already free of any query
 * @returns {string|null}
 */
export function filePathFor(pathname) {
  let wanted;
  try {
    wanted = decodeURIComponent(pathname);
  } catch {
    return null;                       // a broken percent escape is not a file
  }
  if (wanted.includes('\0')) return null;

  if (wanted === '' || wanted === '/') wanted = '/index.html';
  else if (wanted === '/logs' || wanted === '/logs/') wanted = '/logs.html';

  // shared/ and data/ are served from the repo root so the browser and the
  // server literally share them. Everything else lives under client/.
  const base = wanted.startsWith('/shared/') || wanted.startsWith('/data/') ? ROOT : CLIENT;
  const full = resolve(join(base, wanted));

  const allowed = OPEN_FOLDERS.some((folder) => full === folder || full.startsWith(folder + sep));
  return allowed ? full : null;
}

/** True for anything under client/art, which is the only cached folder. */
function isArt(file) {
  return file.startsWith(join(CLIENT, 'art') + sep);
}

/**
 * Answer one request with a file.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {string} pathname
 */
export async function serveStatic(req, res, pathname) {
  let file = filePathFor(pathname);
  if (!file) return notFound(res);

  let info = await describe(file);
  if (info?.isDirectory()) {
    file = join(file, 'index.html');
    info = await describe(file);
  }
  if (!info?.isFile()) return notFound(res);

  res.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': info.size,
    // Nothing is cached while the team is building, otherwise a teammate
    // reloads after a change and sees yesterday's screen.
    'Cache-Control': isArt(file) ? ART_CACHE : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

async function describe(file) {
  try {
    return await fsp.stat(file);
  } catch {
    return null;
  }
}

/** @param {import('node:http').ServerResponse} res */
export function notFound(res) {
  const body = 'There is nothing at that address. Try the front page at /';
  res.writeHead(404, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}
