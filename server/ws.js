/**
 * A WebSocket server, written out by hand.
 *
 * The project has no dependencies, so this is the server half of RFC 6455:
 * the handshake, frame parsing with the client's mask, fragmented messages,
 * ping and pong, and close. It is the only way the browser and the room talk
 * to each other, so it is written to be dull and strict rather than clever.
 * Anything it does not understand ends the connection with a close code
 * instead of being guessed at.
 *
 * Everything above this file speaks JSON objects. A frame that is not valid
 * JSON comes out as a 'badMessage' event so the room can answer politely.
 */

import { createHash, randomBytes } from 'node:crypto';

/** The constant every WebSocket handshake in the world mixes into the key. */
const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** Nothing this app sends comes close to a megabyte, so anything bigger is a mistake or an attack. */
const MAX_MESSAGE = 1024 * 1024;

const OPCODE = { continuation: 0x0, text: 0x1, binary: 0x2, close: 0x8, ping: 0x9, pong: 0xa };

/** How often we poke a quiet socket, and how long we wait before giving up on it. */
const PING_EVERY = 30_000;
const SILENCE_LIMIT = 90_000;

/**
 * Attach a WebSocket endpoint to an ordinary node:http server.
 *
 * @param {import('node:http').Server} httpServer
 * @param {object} options
 * @param {string} [options.path] the one path that accepts an upgrade
 * @param {(conn: WsConnection, req: import('node:http').IncomingMessage) => void} options.onConnection
 * @returns {{connections: Set<WsConnection>, close: () => void}}
 */
export function createWebSocketServer(httpServer, { path = '/ws', onConnection } = {}) {
  /** @type {Set<WsConnection>} */
  const connections = new Set();

  httpServer.on('upgrade', (req, socket, head) => {
    const asked = (req.url ?? '/').split('?')[0];
    if (asked !== path) return refuse(socket, 404, 'No socket here');

    const key = req.headers['sec-websocket-key'];
    const upgrade = String(req.headers.upgrade ?? '').toLowerCase();
    const version = String(req.headers['sec-websocket-version'] ?? '');
    if (upgrade !== 'websocket' || typeof key !== 'string' || version !== '13') {
      return refuse(socket, 400, 'That is not a WebSocket handshake this server knows');
    }

    const accept = createHash('sha1').update(key + MAGIC).digest('base64');
    socket.write([
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n'));

    socket.setNoDelay(true);
    socket.setTimeout(0);

    const conn = makeConnection(socket, req);
    connections.add(conn);
    conn.on('close', () => connections.delete(conn));
    // Bytes that arrived in the same packet as the handshake belong to the
    // first frame, so they go through the parser like anything else.
    if (head && head.length > 0) conn.feed(head);
    onConnection?.(conn, req);
  });

  // A phone that goes into a pocket stops sending without ever closing the
  // socket. The ping keeps the connection honest and the silence limit frees
  // the seat for somebody else.
  const heartbeat = setInterval(() => {
    const now = Date.now();
    for (const conn of connections) {
      if (now - conn.lastSeen > SILENCE_LIMIT) conn.destroy();
      else conn.ping();
    }
  }, PING_EVERY);
  if (typeof heartbeat.unref === 'function') heartbeat.unref();

  return {
    connections,
    close() {
      clearInterval(heartbeat);
      for (const conn of [...connections]) conn.close(1001, 'The server is stopping');
    },
  };
}

/**
 * Turn down an upgrade with a plain HTTP answer, which is what a browser
 * hitting the wrong path should see.
 */
function refuse(socket, status, why) {
  socket.end(`HTTP/1.1 ${status} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

/**
 * One live connection.
 *
 * @typedef {object} WsConnection
 * @property {string} id
 * @property {number} lastSeen
 * @property {Record<string, any>} ctx anything the room wants to hang on it
 * @property {(message: object) => void} send
 * @property {(code?: number, reason?: string) => void} close
 * @property {(event: 'message'|'badMessage'|'close', handler: Function) => void} on
 */
function makeConnection(socket, req) {
  const id = randomBytes(8).toString('hex');
  /** @type {Record<string, Function[]>} */
  const listeners = { message: [], badMessage: [], close: [] };

  let buffer = Buffer.alloc(0);
  /** @type {Buffer[]} */
  let parts = [];
  let partsOpcode = 0;
  let partsSize = 0;
  let finished = false;

  const conn = {
    id,
    lastSeen: Date.now(),
    ctx: {},
    remoteAddress: socket.remoteAddress ?? '',
    headers: req.headers,

    on(event, handler) {
      listeners[event]?.push(handler);
      return conn;
    },

    send(message) {
      conn.sendText(JSON.stringify(message));
    },

    sendText(text) {
      if (finished || socket.destroyed) return;
      socket.write(frame(OPCODE.text, Buffer.from(text, 'utf8')));
    },

    ping() {
      if (finished || socket.destroyed) return;
      socket.write(frame(OPCODE.ping, Buffer.alloc(0)));
    },

    close(code = 1000, reason = '') {
      if (finished) return;
      const body = Buffer.alloc(2 + Buffer.byteLength(reason));
      body.writeUInt16BE(code, 0);
      body.write(reason, 2, 'utf8');
      if (!socket.destroyed) socket.write(frame(OPCODE.close, body));
      done();
      socket.end();
    },

    destroy() {
      done();
      socket.destroy();
    },

    feed(chunk) {
      conn.lastSeen = Date.now();
      buffer = buffer.length === 0 ? chunk : Buffer.concat([buffer, chunk]);
      read();
    },
  };

  socket.on('data', (chunk) => conn.feed(chunk));
  socket.on('error', () => conn.destroy());
  socket.on('close', () => done());

  function done() {
    if (finished) return;
    finished = true;
    for (const handler of listeners.close) handler();
  }

  /** Something in the stream is wrong, so say which rule was broken and stop. */
  function fail(code, why) {
    conn.close(code, why);
  }

  /**
   * Pull every whole frame out of the buffer. Anything short of a whole frame
   * is left where it is until more bytes turn up.
   */
  function read() {
    while (!finished) {
      if (buffer.length < 2) return;

      const first = buffer[0];
      const second = buffer[1];
      const fin = (first & 0x80) !== 0;
      const reserved = first & 0x70;
      const opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let length = second & 0x7f;
      let at = 2;

      if (reserved !== 0) return fail(1002, 'The reserved bits have to be zero');

      if (length === 126) {
        if (buffer.length < at + 2) return;
        length = buffer.readUInt16BE(at);
        at += 2;
      } else if (length === 127) {
        if (buffer.length < at + 8) return;
        const wide = buffer.readBigUInt64BE(at);
        at += 8;
        if (wide > BigInt(MAX_MESSAGE)) return fail(1009, 'That message is too big');
        length = Number(wide);
      }
      if (length > MAX_MESSAGE) return fail(1009, 'That message is too big');

      // Every frame a browser sends is masked. One that is not did not come
      // from a browser, and the standard says to close rather than read it.
      if (!masked) return fail(1002, 'Frames sent to a server have to be masked');
      if (buffer.length < at + 4) return;
      const mask = buffer.subarray(at, at + 4);
      at += 4;

      if (buffer.length < at + length) return;
      const payload = Buffer.allocUnsafe(length);
      for (let i = 0; i < length; i += 1) payload[i] = buffer[at + i] ^ mask[i & 3];

      buffer = buffer.subarray(at + length);
      handle(fin, opcode, payload);
    }
  }

  function handle(fin, opcode, payload) {
    conn.lastSeen = Date.now();

    const isControl = (opcode & 0x8) !== 0;
    if (isControl) {
      // Control frames are allowed to arrive in the middle of a fragmented
      // message, but they are never fragmented themselves.
      if (!fin || payload.length > 125) return fail(1002, 'A control frame has to be short and whole');
      if (opcode === OPCODE.ping) {
        if (!socket.destroyed) socket.write(frame(OPCODE.pong, payload));
        return;
      }
      if (opcode === OPCODE.pong) return;
      if (opcode === OPCODE.close) {
        const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
        conn.close(code === 1005 ? 1000 : code, '');
        return;
      }
      return fail(1002, 'That control frame is not one this server knows');
    }

    if (opcode === OPCODE.text || opcode === OPCODE.binary) {
      if (parts.length > 0) return fail(1002, 'A new message started before the last one finished');
      if (fin) return deliver(opcode, payload);
      parts = [payload];
      partsOpcode = opcode;
      partsSize = payload.length;
      return;
    }

    if (opcode === OPCODE.continuation) {
      if (parts.length === 0) return fail(1002, 'There is no message for that piece to continue');
      partsSize += payload.length;
      if (partsSize > MAX_MESSAGE) return fail(1009, 'That message is too big');
      parts.push(payload);
      if (!fin) return;
      const whole = Buffer.concat(parts, partsSize);
      parts = [];
      partsSize = 0;
      return deliver(partsOpcode, whole);
    }

    return fail(1002, 'That frame type is not one this server knows');
  }

  function deliver(opcode, payload) {
    if (opcode === OPCODE.binary) return fail(1003, 'This server only speaks text');
    const text = payload.toString('utf8');
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      for (const handler of listeners.badMessage) handler(text);
      return;
    }
    if (message === null || typeof message !== 'object') {
      for (const handler of listeners.badMessage) handler(text);
      return;
    }
    for (const handler of listeners.message) handler(message);
  }

  return conn;
}

/**
 * Wrap a payload in a frame. Everything a server sends is whole and unmasked,
 * which keeps this side of it to three cases of length.
 *
 * @param {number} opcode
 * @param {Buffer} payload
 */
function frame(opcode, payload) {
  const length = payload.length;
  let header;
  if (length < 126) {
    header = Buffer.allocUnsafe(2);
    header[1] = length;
  } else if (length < 65536) {
    header = Buffer.allocUnsafe(4);
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  header[0] = 0x80 | opcode;           // FIN is always set: we never fragment
  return Buffer.concat([header, payload], header.length + length);
}
