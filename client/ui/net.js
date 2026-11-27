/**
 * Talking to the room server.
 *
 * One socket, JSON both ways, and it reconnects on its own if the wifi blinks,
 * because a phone that locks for twenty seconds should not cost somebody their
 * seat. The server keeps the seat for a few minutes, so coming back just means
 * saying hello again with the same token.
 */

const RETRY_MS = [400, 900, 1800, 3000, 5000];

/**
 * @param {object} options
 * @param {string} options.token
 * @param {(message: any) => void} options.onMessage
 * @param {(status: 'connecting'|'open'|'lost') => void} options.onStatus
 */
export function connect({ token, onMessage, onStatus }) {
  let socket = null;
  let tries = 0;
  let closed = false;
  let keepAlive = 0;
  /** Anything sent before the socket was ready waits here. */
  const outbox = [];

  function open() {
    if (closed) return;
    onStatus('connecting');
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    socket = new WebSocket(`${scheme}://${location.host}/ws`);

    socket.addEventListener('open', () => {
      tries = 0;
      socket.send(JSON.stringify({ t: 'hello', token }));
      while (outbox.length) socket.send(JSON.stringify(outbox.shift()));
      onStatus('open');
      clearInterval(keepAlive);
      keepAlive = setInterval(() => send({ t: 'ping' }), 25000);
    });

    socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message.t === 'pong') return;
      onMessage(message);
    });

    socket.addEventListener('close', () => {
      clearInterval(keepAlive);
      if (closed) return;
      onStatus('lost');
      const wait = RETRY_MS[Math.min(tries, RETRY_MS.length - 1)];
      tries += 1;
      setTimeout(open, wait);
    });

    socket.addEventListener('error', () => socket?.close());
  }

  function send(message) {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    else if (message.t !== 'ping') outbox.push(message);
  }

  open();

  return {
    send,
    close() {
      closed = true;
      clearInterval(keepAlive);
      socket?.close();
    },
  };
}

/* ------------------------------------------------------------------ http */

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!res.ok) {
    throw new Error(json?.error ?? json?.message ?? `That did not work (${res.status})`);
  }
  return json;
}

/** Is there a server behind this page, or was it opened as a plain file? */
export async function serverIsThere() {
  if (location.protocol === 'file:') return false;
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    return res.ok;
  } catch {
    return false;
  }
}
