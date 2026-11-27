#!/usr/bin/env node
/**
 * The whole server, in one process.
 *
 * Start it with `node server/index.js` and it serves the app, holds the online
 * rooms and writes the playtest log. There is nothing to install and nothing
 * to build, so a teammate with Node on their laptop can run a session for the
 * room without touching a terminal twice.
 *
 *   PORT              which port to listen on, 3000 by default
 *   HOST              which address to bind, 0.0.0.0 by default
 *   PLAYTEST_PASSWORD the password tester1 to tester4 share
 *   GUESTS=off        turn off guest sign in
 *   BOT_DELAY_MS      how long a bot waits before moving, 700 by default
 *   PLAYTEST_DB       where to keep the database file
 */

import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';

import { loadData } from '../shared/engine/load-node.js';
import { createAuth } from './auth.js';
import { openDatabase } from './db.js';
import { createLog, createLogRoutes } from './log.js';
import { createRoomServer } from './rooms.js';
import { serveStatic } from './static.js';
import { createWebSocketServer } from './ws.js';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';

/** Big enough for a long pass-and-play game, small enough to be no use to anyone else. */
const MAX_BODY = 4 * 1024 * 1024;

const data = loadData();
const db = openDatabase();
const auth = createAuth(db);
const log = createLog(db);
const routeLogs = createLogRoutes({ log, auth });
const roomServer = createRoomServer({ data, log, auth });

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    // The browser asks this before offering online rooms, because the same
    // files also work when somebody opens them with no server behind them.
    if (url.pathname === '/api/health') {
      return send(res, { json: { ok: true, game: '3Q' } });
    }

    if (url.pathname.startsWith('/api/')) {
      const body = await readJson(req);
      if (body === TOO_BIG) return send(res, { status: 413, json: { error: 'That was too much to send at once.' } });

      const answer = auth.route(req, url, body) ?? routeLogs(req, url, body);
      if (answer) return send(res, answer);
      return send(res, { status: 404, json: { error: 'There is nothing at that address.' } });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(res, { status: 405, json: { error: 'That is not something this address does.' } });
    }
    await serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error('Something went wrong answering a request:', err);
    if (!res.headersSent) send(res, { status: 500, json: { error: 'Something went wrong on the server.' } });
    else res.end();
  }
});

createWebSocketServer(server, { path: '/ws', onConnection: roomServer.onConnection });

server.listen(PORT, HOST, () => {
  const lan = lanAddress();
  console.log('');
  console.log('3Q is running.');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  if (lan) console.log(`  On the same wifi:   http://${lan}:${PORT}`);
  console.log(`  The playtest log:   http://localhost:${PORT}/logs`);
  console.log(`  Guest sign in:      ${auth.guestsAllowed ? 'on' : 'off'}`);
  if (lan) console.log('Anyone on the same wifi can open that second address and join with the room code.');
  console.log('Press Control C to stop.');
  console.log('');
});

/* ----------------------------------------------------------------- bits */

const TOO_BIG = Symbol('too big');

/**
 * Read a JSON body, or an empty object when there is none. A body that keeps
 * coming is cut off rather than held in memory.
 * @returns {Promise<object|symbol>}
 */
function readJson(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return Promise.resolve({});
  return new Promise((resolve) => {
    /** @type {Buffer[]} */
    const parts = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        req.destroy();
        resolve(TOO_BIG);
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => {
      if (parts.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString('utf8')));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

/**
 * Write one answer. Routes hand back either JSON or a lump of text, so this is
 * the only place that knows about headers.
 */
function send(res, { status = 200, json, text, type, filename }) {
  const body = text ?? JSON.stringify(json ?? {});
  /** @type {Record<string, string|number>} */
  const headers = {
    'Content-Type': type ?? 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  };
  if (filename) headers['Content-Disposition'] = `attachment; filename="${filename}"`;
  res.writeHead(status, headers);
  res.end(body);
}

/** The address a phone on the same wifi can reach, if there is one. */
function lanAddress() {
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === 'IPv4' && !address.internal) return address.address;
    }
  }
  return null;
}

/* ------------------------------------------------------------- stopping */

let stopping = false;

function shutDown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`\nStopping after ${signal}. Games still in play are being written down as unfinished.`);
  roomServer.stop();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  // Sockets that are still open should not hold the whole thing up.
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', () => shutDown('Control C'));
process.on('SIGTERM', () => shutDown('a stop signal'));
