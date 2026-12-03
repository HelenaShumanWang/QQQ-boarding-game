/**
 * Signing in.
 *
 * This is a playtest tool for four people and their friends, so it holds the
 * least it can: a name, a password hash and a token. No email, no reset flow,
 * nothing personal. Passwords still go through scrypt with a salt of their
 * own, because teammates reuse passwords everywhere and a playtest tool is no
 * excuse for storing one in the clear.
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Used when nobody has set PLAYTEST_PASSWORD. The repo is private and so is this. */
export const DEFAULT_PASSWORD = 'threequotient';

/** Cost settings for scrypt. These need about 16 MB and a few milliseconds each. */
const SCRYPT = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;

/**
 * The one password the testers and the log pages share, and where it came
 * from, so the server can say so on startup without ever printing it.
 * @returns {{password: string, source: string}}
 */
export function playtestPassword() {
  const fromEnv = process.env.PLAYTEST_PASSWORD;
  return fromEnv
    ? { password: fromEnv, source: 'the PLAYTEST_PASSWORD setting' }
    : { password: DEFAULT_PASSWORD, source: 'the built in default, because PLAYTEST_PASSWORD was not set' };
}

/**
 * Hash a password for storage as "scrypt:<salt>:<hash>".
 * @param {string} password
 */
export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH, SCRYPT);
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

/**
 * Check a password against a stored hash in constant time, so a wrong guess
 * takes exactly as long as a nearly right one.
 * @param {string} password
 * @param {string|null|undefined} stored
 */
export function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false;
  const [kind, saltHex, hashHex] = stored.split(':');
  if (kind !== 'scrypt' || !saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length, SCRYPT);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/** Compare two short strings without leaking how much of one matched. */
export function sameSecret(a, b) {
  const left = Buffer.from(String(a ?? ''), 'utf8');
  const right = Buffer.from(String(b ?? ''), 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** A token is 32 random bytes written out in hex. */
export function newToken() {
  return randomBytes(32).toString('hex');
}

/** Tidy a name someone typed, so a stray space or a control character cannot sneak in. */
function cleanName(name) {
  return String(name ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 24);
}

/** @param {object} row a users row @returns {{id: number, name: string, isTester: boolean, guest: boolean}} */
function toUser(row) {
  return {
    id: Number(row.id),
    name: row.name,
    isTester: row.is_tester === 1,
    guest: row.password_hash === null,
  };
}

/**
 * Everything the HTTP routes need to know about who is who.
 *
 * @param {object} db an open node:sqlite database
 */
export function createAuth(db) {
  const { password: teamPassword, source: passwordSource } = playtestPassword();
  const guestsAllowed = process.env.GUESTS !== 'off';

  const findByName = db.prepare('SELECT * FROM users WHERE lower(name) = lower(?)');
  const findById = db.prepare('SELECT * FROM users WHERE id = ?');
  const addUser = db.prepare('INSERT INTO users (name, password_hash, is_tester, created_at) VALUES (?, ?, ?, ?)');
  const addSession = db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)');
  const findSession = db.prepare('SELECT * FROM sessions WHERE token = ?');

  /** Hand out a token and remember it. There is no expiry: a playtest evening is short. */
  function startSession(user) {
    const token = newToken();
    addSession.run(token, user.id, new Date().toISOString());
    return token;
  }

  /** @param {string|undefined|null} token */
  function userForToken(token) {
    if (typeof token !== 'string' || token.length < 16) return null;
    const session = findSession.get(token);
    if (!session) return null;
    const row = findById.get(session.user_id);
    return row ? toUser(row) : null;
  }

  /** Pull the bearer token off a request and look up who it belongs to. */
  function userFromRequest(req) {
    const header = String(req.headers.authorization ?? '');
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    return match ? userForToken(match[1]) : null;
  }

  /**
   * The gate on the playtest log. Either you are signed in with a real
   * account, or you sent the team password straight through.
   */
  function isTeam(req) {
    const header = req.headers['x-team-password'];
    if (typeof header === 'string' && sameSecret(header, teamPassword)) return true;
    const user = userFromRequest(req);
    return Boolean(user && !user.guest);
  }

  /** POST /api/login */
  function login(body) {
    const name = cleanName(body?.name);
    const password = String(body?.password ?? '');
    if (!name || !password) {
      return { status: 400, json: { error: 'Please give a name and a password.' } };
    }
    const row = findByName.get(name);
    if (!row || row.password_hash === null || !verifyPassword(password, row.password_hash)) {
      // The same answer either way, so nobody can fish for which names exist.
      return { status: 401, json: { error: 'That name and password do not match an account.' } };
    }
    const user = toUser(row);
    return { status: 200, json: { token: startSession(user), user } };
  }

  /** POST /api/guest */
  function guest(body) {
    if (!guestsAllowed) {
      return { status: 403, json: { error: 'Guests are turned off right now. Please use a playtest account.' } };
    }
    const wanted = cleanName(body?.name);
    if (!wanted) return { status: 400, json: { error: 'Please pick a name first.' } };

    // Two people called Kate can both play. The second one becomes Kate 2,
    // which keeps the names unique without turning anybody away.
    let name = wanted;
    for (let n = 2; findByName.get(name) && n < 100; n += 1) name = `${wanted} ${n}`;

    const info = addUser.run(name, null, 0, new Date().toISOString());
    const user = toUser(findById.get(Number(info.lastInsertRowid)));
    return { status: 200, json: { token: startSession(user), user } };
  }

  /** GET /api/me */
  function me(req) {
    const user = userFromRequest(req);
    if (!user) return { status: 401, json: { error: 'Please sign in again.' } };
    return { status: 200, json: { user } };
  }

  /**
   * Answer the three sign in routes, or return null so the caller can try the
   * next thing.
   * @returns {{status: number, json: object}|null}
   */
  function route(req, url, body) {
    if (req.method === 'POST' && url.pathname === '/api/login') return login(body);
    if (req.method === 'POST' && url.pathname === '/api/guest') return guest(body);
    if (req.method === 'GET' && url.pathname === '/api/me') return me(req);
    return null;
  }

  return {
    route, login, guest, me,
    userForToken, userFromRequest, isTeam,
    guestsAllowed, passwordSource,
  };
}
