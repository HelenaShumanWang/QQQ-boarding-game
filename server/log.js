/**
 * The playtest log.
 *
 * Every game the app plays leaves a row behind, and every turn inside it. The
 * point is tuning: Kate's numbers as written finish about one game in ten,
 * because EQ and FQ run short, and the only way to tell whether a change fixed
 * that is to play a pile of games and look. So the log keeps the things an
 * argument about balance needs: how long a game ran, how many projects got
 * done, how much went to waste, and which stat a project was still waiting on
 * when the last card finally went in.
 *
 * A pass-and-play game has no server while it is being played, so the browser
 * keeps the same rows in local storage and posts them here afterwards.
 */

/** A guard on uploads from the browser, so one bad post cannot fill the disk. */
const MAX_UPLOAD_ROWS = 5000;

/**
 * @param {object} db an open node:sqlite database
 */
export function createLog(db) {
  const insertGame = db.prepare(`
    INSERT INTO games (seed, mode, size_key, scale_json, reshuffle, stars_to_win, players_json, started_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const closeGame = db.prepare(`
    UPDATE games SET ended_at = ?, rounds = ?, projects_done = ?, winner = ?, ended = ?, abandoned = ?
    WHERE id = ?`);
  const insertTurn = db.prepare(`
    INSERT INTO turns (game_id, round, seat, player_name, deck_drawn, card_drawn, slot,
                       cards_committed, iq_added, eq_added, fq_added, overshoot, seconds)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const insertProject = db.prepare(`
    INSERT INTO projects (game_id, project_id, round, partners_json, cards, overshoot, last_stat)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const countTurns = db.prepare('SELECT game_id, COUNT(*) AS turns FROM turns GROUP BY game_id');
  const isOpen = db.prepare('SELECT id FROM games WHERE id = ? AND ended_at IS NULL');

  /**
   * Open a row for a game that is starting.
   * @returns {number} the game id, which the room holds until the game ends
   */
  function startGame({ seed, mode, sizeKey, scale, reshuffle, starsToWin, players, startedAt }) {
    const info = insertGame.run(
      text(seed), text(mode), text(sizeKey), JSON.stringify(scale ?? null),
      flag(reshuffle), num(starsToWin), JSON.stringify(players ?? []),
      text(startedAt) ?? new Date().toISOString(),
    );
    return Number(info.lastInsertRowid);
  }

  /** One finished turn. Called once per endTurn, so a Changing World detour stays inside its turn. */
  function recordTurn(gameId, turn) {
    if (!gameId) return;
    insertTurn.run(
      gameId, num(turn.round), num(turn.seat), text(turn.playerName),
      text(turn.deckDrawn), text(turn.cardDrawn), num(turn.slot),
      num(turn.cardsCommitted), num(turn.iqAdded), num(turn.eqAdded), num(turn.fqAdded),
      num(turn.overshoot), num(turn.seconds),
    );
  }

  /** One project that just got its gold stars. */
  function recordProject(gameId, project) {
    if (!gameId) return;
    insertProject.run(
      gameId, text(project.projectId), num(project.round),
      JSON.stringify(project.partners ?? []), num(project.cards), num(project.overshoot),
      text(project.lastStat),
    );
  }

  /**
   * Close the row. `ended` means somebody reached the star target. A game that
   * ran out of rounds, or that everybody walked away from, is closed too, and
   * says which it was.
   */
  function finishGame(gameId, { rounds, projectsDone, winner, ended, abandoned, endedAt } = {}) {
    if (!gameId || !isOpen.get(gameId)) return;
    closeGame.run(
      text(endedAt) ?? new Date().toISOString(),
      num(rounds), num(projectsDone), text(winner) ?? 'none',
      flag(ended), flag(abandoned), gameId,
    );
  }

  /* ----------------------------------------------------------- reading it */

  /** The most recent games, newest first, with their turn counts. */
  function recentGames(limit = 50) {
    const rows = db.prepare('SELECT * FROM games ORDER BY id DESC LIMIT ?').all(clamp(limit, 1, 500));
    const turnCounts = new Map(countTurns.all().map((row) => [row.game_id, row.turns]));
    return rows.map((row) => ({ ...gameToJson(row), turns: turnCounts.get(row.id) ?? 0 }));
  }

  /**
   * The numbers worth watching, over every game that has finished.
   *
   * The medians only count games that actually reached a winner, because a
   * game that ran out of rounds or got abandoned would drag every number
   * towards the round limit and hide the thing being measured.
   */
  function summary() {
    const closed = db.prepare('SELECT * FROM games WHERE ended_at IS NOT NULL').all();
    const lastStat = { iq: 0, eq: 0, fq: 0 };
    for (const row of db.prepare("SELECT last_stat, COUNT(*) AS n FROM projects WHERE last_stat IN ('iq','eq','fq') GROUP BY last_stat").all()) {
      lastStat[row.last_stat] = row.n;
    }

    const bySize = [];
    for (const key of [...new Set(closed.map((row) => row.size_key ?? 'unknown'))].sort()) {
      bySize.push({ sizeKey: key, ...figures(closed.filter((row) => (row.size_key ?? 'unknown') === key)) });
    }

    return {
      ...figures(closed),
      abandoned: closed.filter((row) => row.abandoned === 1).length,
      inPlay: db.prepare('SELECT COUNT(*) AS n FROM games WHERE ended_at IS NULL').get().n,
      lastStatFilled: lastStat,
      bySize,
    };
  }

  /** The shared shape of the summary, for the whole log and for one size setting. */
  function figures(rows) {
    const ended = rows.filter((row) => row.ended === 1);
    return {
      games: rows.length,
      ended: ended.length,
      endedPct: rows.length === 0 ? 0 : Math.round((ended.length / rows.length) * 1000) / 10,
      medianRounds: median(ended.map((row) => row.rounds)),
      medianProjects: median(ended.map((row) => row.projects_done)),
      medianMinutes: median(ended.map(minutesOf)),
    };
  }

  /** One table as CSV, for anyone who would rather work in a spreadsheet. */
  function csv(table) {
    if (!['games', 'turns', 'projects'].includes(table)) return null;
    const rows = db.prepare(`SELECT * FROM ${table} ORDER BY id`).all();
    const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
    const lines = [columns.join(',')];
    for (const row of rows) lines.push(columns.map((name) => csvCell(row[name])).join(','));
    return `${lines.join('\n')}\n`;
  }

  /**
   * Take a pass-and-play game the browser recorded while there was no server.
   * The shape is the same as the rows above, in camel case, either wrapped in
   * a `game` key or spread across the top level.
   */
  function upload(payload) {
    const body = payload?.game ? { ...payload.game, turns: payload.turns, projects: payload.projects } : payload;
    if (!body || typeof body !== 'object') {
      return { status: 400, json: { error: 'That upload did not look like a game.' } };
    }
    const turns = Array.isArray(body.turns) ? body.turns : [];
    const projects = Array.isArray(body.projects) ? body.projects : [];
    if (turns.length + projects.length > MAX_UPLOAD_ROWS) {
      return { status: 413, json: { error: 'That game has more rows than the log will take.' } };
    }

    const gameId = startGame({
      seed: body.seed,
      mode: body.mode ?? 'pass-and-play',
      sizeKey: body.sizeKey ?? body.size_key,
      scale: body.scale,
      reshuffle: body.reshuffle,
      starsToWin: body.starsToWin ?? body.stars_to_win,
      players: body.players,
      startedAt: body.startedAt ?? body.started_at,
    });
    for (const turn of turns) recordTurn(gameId, turn);
    for (const project of projects) recordProject(gameId, project);
    finishGame(gameId, {
      rounds: body.rounds,
      projectsDone: body.projectsDone ?? body.projects_done ?? projects.length,
      winner: body.winner,
      ended: body.ended,
      abandoned: body.abandoned,
      endedAt: body.endedAt ?? body.ended_at,
    });
    return { status: 200, json: { ok: true, gameId, turns: turns.length, projects: projects.length } };
  }

  return { startGame, recordTurn, recordProject, finishGame, recentGames, summary, csv, upload };
}

/**
 * The log routes, all behind the team password.
 *
 * @param {object} parts
 * @param {ReturnType<createLog>} parts.log
 * @param {{isTeam: (req: object) => boolean}} parts.auth
 */
export function createLogRoutes({ log, auth }) {
  /**
   * @returns {{status: number, json?: object, text?: string, type?: string}|null}
   *   null when the request is not one of ours
   */
  return function routeLogs(req, url, body) {
    const path = url.pathname;
    const ours = path === '/api/logs' || path === '/api/logs.csv'
      || path === '/api/logs/summary' || path === '/api/logs/upload';
    if (!ours) return null;

    // Reading the log is for the team. Adding to it is open, because the most
    // valuable games are the pass and play ones on somebody's phone, where
    // nobody signed in and the whole point is not to interrupt the game to ask.
    if (path !== '/api/logs/upload' && !auth.isTeam(req)) {
      return { status: 401, json: { error: 'The playtest log is for the team. Please sign in first.' } };
    }

    if (req.method === 'GET' && path === '/api/logs') {
      return { status: 200, json: { games: log.recentGames(Number(url.searchParams.get('limit') ?? 50)) } };
    }
    if (req.method === 'GET' && path === '/api/logs/summary') {
      return { status: 200, json: log.summary() };
    }
    if (req.method === 'GET' && path === '/api/logs.csv') {
      const table = url.searchParams.get('table') ?? 'games';
      const text = log.csv(table);
      if (text === null) return { status: 400, json: { error: 'Ask for games, turns or projects.' } };
      return { status: 200, text, type: 'text/csv; charset=utf-8', filename: `3q-${table}.csv` };
    }
    if (req.method === 'POST' && path === '/api/logs/upload') {
      return log.upload(body);
    }
    return { status: 405, json: { error: 'That is not something this address does.' } };
  };
}

/* ------------------------------------------------------------------ bits */

function gameToJson(row) {
  return {
    id: row.id,
    seed: row.seed,
    mode: row.mode,
    sizeKey: row.size_key,
    scale: parseJson(row.scale_json, null),
    reshuffle: row.reshuffle === 1,
    starsToWin: row.stars_to_win,
    players: parseJson(row.players_json, []),
    startedAt: row.started_at,
    endedAt: row.ended_at,
    rounds: row.rounds,
    projectsDone: row.projects_done,
    winner: row.winner,
    ended: row.ended === 1,
    abandoned: row.abandoned === 1,
    minutes: minutesOf(row),
  };
}

function minutesOf(row) {
  const from = Date.parse(row.started_at ?? '');
  const to = Date.parse(row.ended_at ?? '');
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
  return Math.round(((to - from) / 60000) * 10) / 10;
}

function median(values) {
  const sorted = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return Math.round(value * 10) / 10;
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseJson(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

/** SQLite takes numbers, text and null, so everything is pushed into one of those. */
function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function text(value) {
  if (value === null || value === undefined) return null;
  return String(value);
}

function flag(value) {
  return value ? 1 : 0;
}

function clamp(value, low, high) {
  const n = Number(value);
  if (!Number.isFinite(n)) return low;
  return Math.min(high, Math.max(low, Math.round(n)));
}
