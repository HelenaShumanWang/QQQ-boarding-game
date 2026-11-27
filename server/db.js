/**
 * The playtest database.
 *
 * One SQLite file beside the server, holding accounts, tokens and the record
 * of every game played. It exists so the team can answer "is the short game
 * actually shorter" with a number instead of a memory of last Tuesday.
 *
 * Nothing here is clever. The tables are the ones written down in
 * docs/protocol.md, the migration step only ever adds, and a missing file is
 * simply a database that has not been used yet.
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hashPassword, playtestPassword } from './auth.js';

// node:sqlite is still marked experimental, so Node prints a warning the
// moment it loads. The team starts this from a terminal, and that warning
// reads like something broke, so we drop that one line and let every other
// warning through. The import has to be dynamic for the patch to be in place
// before the module runs.
const passWarningThrough = process.emitWarning.bind(process);
process.emitWarning = (warning, ...rest) => {
  const text = typeof warning === 'string' ? warning : warning?.message ?? '';
  if (text.includes('SQLite is an experimental feature')) return;
  passWarningThrough(warning, ...rest);
};
const { DatabaseSync } = await import('node:sqlite');
process.emitWarning = passWarningThrough;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Where the file lives unless something says otherwise. */
export const DB_FILE = process.env.PLAYTEST_DB || join(ROOT, 'playtest.db');

/** The four testers that exist on every copy of this app. */
export const TESTER_NAMES = ['tester1', 'tester2', 'tester3', 'tester4'];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  is_tester     INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS games (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  seed          TEXT,
  mode          TEXT,
  size_key      TEXT,
  scale_json    TEXT,
  reshuffle     INTEGER,
  stars_to_win  INTEGER,
  players_json  TEXT,
  started_at    TEXT,
  ended_at      TEXT,
  rounds        INTEGER,
  projects_done INTEGER,
  winner        TEXT,
  ended         INTEGER,
  abandoned     INTEGER
);

CREATE TABLE IF NOT EXISTS turns (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id         INTEGER NOT NULL REFERENCES games(id),
  round           INTEGER,
  seat            INTEGER,
  player_name     TEXT,
  deck_drawn      TEXT,
  card_drawn      TEXT,
  slot            INTEGER,
  cards_committed INTEGER,
  iq_added        INTEGER,
  eq_added        INTEGER,
  fq_added        INTEGER,
  overshoot       INTEGER,
  seconds         REAL
);

CREATE TABLE IF NOT EXISTS projects (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id       INTEGER NOT NULL REFERENCES games(id),
  project_id    TEXT,
  round         INTEGER,
  partners_json TEXT,
  cards         INTEGER,
  overshoot     INTEGER
);

CREATE INDEX IF NOT EXISTS turns_by_game    ON turns (game_id);
CREATE INDEX IF NOT EXISTS projects_by_game ON projects (game_id);
CREATE INDEX IF NOT EXISTS sessions_by_user ON sessions (user_id);
`;

/**
 * Changes made after the first playtest. Each one only ever adds something,
 * so an old playtest.db from a teammate's laptop still opens and still holds
 * every game they played.
 */
const MIGRATIONS = [
  {
    name: 'projects.last_stat',
    // Which stat a project was still waiting on when the last card went in.
    // The balance question the team keeps asking is whether EQ and FQ run
    // short, and this column is what answers it in one query.
    run(db) {
      addColumn(db, 'projects', 'last_stat', 'TEXT');
    },
  },
];

/**
 * Open the database, make sure it has every table and column, and put the
 * four testers in it if they are not there yet.
 *
 * @param {string} [file]
 * @param {{quiet?: boolean}} [options]
 */
export function openDatabase(file = DB_FILE, options = {}) {
  const db = new DatabaseSync(file);
  // A write ahead log lets the logs page read while a game is still writing.
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  migrate(db);
  seedTesters(db, options);
  return db;
}

/** Run every migration that has not run on this file yet. */
function migrate(db) {
  db.exec('CREATE TABLE IF NOT EXISTS applied_changes (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const seen = db.prepare('SELECT name FROM applied_changes WHERE name = ?');
  const mark = db.prepare('INSERT INTO applied_changes (name, applied_at) VALUES (?, ?)');
  for (const change of MIGRATIONS) {
    if (seen.get(change.name)) continue;
    change.run(db);
    mark.run(change.name, new Date().toISOString());
  }
}

/** Add a column, unless this copy of the file already has it. */
function addColumn(db, table, column, type) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
  if (columns.includes(column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}

/**
 * Put tester1 to tester4 in the database on first run. They all share one
 * password so the team can hand it round before a session without anybody
 * needing to make an account.
 *
 * @param {object} db
 * @param {{quiet?: boolean}} [options]
 * @returns {string[]} the names that were created just now
 */
export function seedTesters(db, options = {}) {
  const { password, source } = playtestPassword();
  const find = db.prepare('SELECT id FROM users WHERE lower(name) = lower(?)');
  const add = db.prepare('INSERT INTO users (name, password_hash, is_tester, created_at) VALUES (?, ?, 1, ?)');

  const made = [];
  for (const name of TESTER_NAMES) {
    if (find.get(name)) continue;
    add.run(name, hashPassword(password), new Date().toISOString());
    made.push(name);
  }

  // The password itself never goes anywhere near the terminal, only where it
  // came from, so a screenshot of a playtest session gives nothing away.
  if (made.length > 0 && !options.quiet) {
    console.log(`Playtest accounts ready: ${made.join(', ')}. Their password comes from ${source}.`);
  }
  return made;
}
