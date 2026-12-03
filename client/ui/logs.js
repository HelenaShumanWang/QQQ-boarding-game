/**
 * The playtest log page, at /logs.
 *
 * This is the page the team reads while tuning the numbers. Kate's numbers as
 * written finish about one game in ten, because EQ and FQ run short, so the
 * question this page has to answer is always the same one: did the change we
 * just made get games finishing, and which stat is still holding projects up?
 *
 * Everything here reads the routes in docs/protocol.md and nothing else. There
 * is no chart library and no CDN, so the one picture on the page, the band
 * showing which stat a project was last waiting on, is drawn out of divs.
 */

const TOKEN_KEY = '3q.token';

/** The log keeps every game, but a page of two hundred is plenty to read. */
const GAME_LIMIT = 200;

/** The three tables the server will hand over as CSV. */
const CSV_TABLES = ['games', 'turns', 'projects'];

/** Shown instead of a median when no game has finished yet. */
const NOT_YET = 'not yet';

const state = {
  /** @type {string|null} */ token: null,
  /** @type {{name: string}|null} */ user: null,
  /** @type {object|null} */ summary: null,
  /** @type {object[]} */ games: [],
  /** Labels for the project size settings, read from data/settings.json. @type {Record<string, string>} */
  sizeLabels: {},
  /** Which size the team is looking at, or 'all'. */
  sizeFilter: 'all',
  /** @type {{key: string, direction: number}} */ sort: { key: 'when', direction: -1 },
  /** Game ids whose turns are open underneath them. @type {Set<number>} */
  expanded: new Set(),
  /** Turns arrive as one CSV for the whole log, so they are fetched once and kept. */
  /** @type {Map<string, object[]>|null} */ turnsByGame: null,
  /** @type {'idle'|'loading'|'ready'|'failed'} */ turnsState: 'idle',
  /** Card ids are not readable, so titles are looked up once they are needed. */
  /** @type {Map<string, string>|null} */ cardTitles: null,
};

/* ------------------------------------------------------------ small tools */

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * Build an element. Text always goes in as text, never as markup, because
 * player names are typed by people and a name is not a safe thing to trust.
 *
 * @param {string} tag
 * @param {object} [props] className, text, and any attribute as attr:{...}
 * @param {(Node|string|null|false|undefined)[]} [children]
 */
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = String(props.text);
  for (const [name, value] of Object.entries(props.attr ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    node.setAttribute(name, String(value));
  }
  for (const [name, value] of Object.entries(props.style ?? {})) {
    node.style.setProperty(name, String(value));
  }
  if (props.on) for (const [event, handler] of Object.entries(props.on)) node.addEventListener(event, handler);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/** Empty a node without reaching for innerHTML. */
function clear(node) {
  while (node.firstChild) node.firstChild.remove();
}

/** localStorage throws in a locked down browser, and that is not worth a crash. */
function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* A page that cannot remember the token still works, it just asks again. */
  }
}

/** Thrown by `request` so the caller can tell a stale token from a real problem. */
class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * One fetch, with the bearer token attached and the error shapes the server
 * actually sends turned into something throwable.
 *
 * @param {string} path
 * @param {{method?: string, body?: object, as?: 'json'|'text'}} [options]
 */
async function request(path, options = {}) {
  const { method = 'GET', body, as = 'json' } = options;
  /** @type {Record<string, string>} */
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (body) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'The server did not answer. Is it still running?');
  }

  if (!res.ok) {
    let message = `The server answered with ${res.status}.`;
    try {
      const problem = await res.json();
      if (problem && typeof problem.error === 'string') message = problem.error;
    } catch {
      /* Not every error comes back as JSON, and the status alone will do. */
    }
    throw new ApiError(res.status, message);
  }
  return as === 'text' ? res.text() : res.json();
}

/* --------------------------------------------------------------- signing in */

function showSignIn(message) {
  $('page').hidden = true;
  $('signin').hidden = false;
  const error = $('signin-error');
  error.textContent = message ?? '';
  error.hidden = !message;
  /** @type {HTMLInputElement} */ ($('signin-password')).focus();
}

async function signIn(event) {
  event.preventDefault();
  const name = /** @type {HTMLInputElement} */ ($('signin-name')).value.trim();
  const password = /** @type {HTMLInputElement} */ ($('signin-password')).value;
  const button = /** @type {HTMLButtonElement} */ ($('signin-go'));
  const error = $('signin-error');

  button.disabled = true;
  button.textContent = 'Signing in';
  try {
    const answer = await request('/api/login', { method: 'POST', body: { name, password } });
    state.token = answer.token;
    state.user = answer.user;
    writeToken(answer.token);
    error.hidden = true;
    $('signin').hidden = true;
    await openPage();
  } catch (err) {
    error.textContent = err instanceof Error ? err.message : 'That did not work.';
    error.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = 'Sign in';
  }
}

function signOut() {
  state.token = null;
  state.user = null;
  writeToken(null);
  /** @type {HTMLInputElement} */ ($('signin-password')).value = '';
  showSignIn('You are signed out.');
}

/* ------------------------------------------------------------- loading data */

/** Show the page and fill it. A token the server no longer knows sends us back to sign in. */
async function openPage() {
  $('page').hidden = false;
  try {
    await loadEverything();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      state.token = null;
      writeToken(null);
      showSignIn('That sign in has run out. Please sign in again.');
      return;
    }
    showPageError(err instanceof Error ? err.message : 'Something went wrong reading the log.');
    return;
  }
  render();
}

async function loadEverything() {
  const [summary, logs] = await Promise.all([
    request('/api/logs/summary'),
    request(`/api/logs?limit=${GAME_LIMIT}`),
  ]);
  state.summary = summary;
  state.games = Array.isArray(logs.games) ? logs.games : [];
  showPageError(null);

  // The size labels are only there to make the page read nicely, so a missing
  // settings file should not stop the numbers showing.
  try {
    const settings = await request('/data/settings.json');
    for (const [key, size] of Object.entries(settings.projectSizes ?? {})) {
      if (size && typeof size.label === 'string') state.sizeLabels[key] = size.label;
    }
  } catch {
    /* The raw keys read well enough on their own. */
  }
}

function showPageError(message) {
  const node = $('page-error');
  node.textContent = message ?? '';
  node.hidden = !message;
}

async function refresh() {
  const button = /** @type {HTMLButtonElement} */ ($('refresh'));
  button.disabled = true;
  // Turns and card titles are a snapshot too, so a refresh forgets them and
  // picks them up again the next time somebody opens a game.
  state.turnsByGame = null;
  state.turnsState = 'idle';
  try {
    await openPage();
  } finally {
    button.disabled = false;
  }
}

/* ------------------------------------------------------------------ drawing */

function render() {
  $('who').textContent = state.user ? `Signed in as ${state.user.name}` : '';
  renderSummary();
  renderBottleneck();
  renderSizeChips();
  renderTable();
}

/** The figures for whichever size is picked, straight from the server's summary. */
function figuresInView() {
  const summary = state.summary ?? {};
  if (state.sizeFilter === 'all') return summary;
  const found = (summary.bySize ?? []).find((row) => row.sizeKey === state.sizeFilter);
  return found ?? { games: 0, ended: 0, endedPct: 0, medianRounds: null, medianProjects: null, medianMinutes: null };
}

function renderSummary() {
  const figures = figuresInView();
  const strip = $('summary');
  clear(strip);

  $('summary-note').textContent = summaryNote(figures);

  const tiles = [
    { value: count(figures.games), label: 'games played', note: scopeNote() },
    {
      value: figures.games ? `${round1(figures.endedPct)}%` : NOT_YET,
      label: 'ended with a winner',
      note: figures.games ? `${count(figures.ended)} of ${count(figures.games)}` : 'nothing finished yet',
    },
    { value: numberOr(figures.medianRounds), label: 'rounds, typically', note: 'the middle game' },
    { value: numberOr(figures.medianMinutes), label: 'minutes, typically', note: 'start to winner' },
    { value: numberOr(figures.medianProjects), label: 'projects finished', note: 'per game' },
  ];

  for (const tile of tiles) {
    strip.append(el('div', { className: 'tile' }, [
      el('span', { className: 'tile-value', text: tile.value }),
      el('span', { className: 'tile-label', text: tile.label }),
      el('span', { className: 'tile-note', text: tile.note }),
    ]));
  }
}

/** Says out loud whether the tiles cover the whole log or one size setting. */
function scopeNote() {
  if (state.sizeFilter === 'all') return 'finished games';
  return sizeLabel(state.sizeFilter);
}

/**
 * The server counts only games that reached an ending, so the tiles can read
 * lower than the table. Rather than hide that, the page says it.
 */
function summaryNote(figures) {
  if (state.sizeFilter !== 'all') {
    return `Counting the ${count(figures.games)} finished games that used ${sizeLabel(state.sizeFilter)}.`;
  }
  const inPlay = state.summary?.inPlay ?? 0;
  if (inPlay > 0) {
    return `Counting every game that has finished. ${count(inPlay)} more ${inPlay === 1 ? 'is' : 'are'} still in play and left out of these numbers.`;
  }
  return 'Counting every game that has finished.';
}

/**
 * The band across IQ, EQ and FQ.
 *
 * This is the number the team came for, so it gets the room. A finished
 * project counts once, under whichever stat filled up last, which is as close
 * as the log gets to saying "this is the one people kept chasing".
 */
function renderBottleneck() {
  const host = $('bottleneck');
  clear(host);

  const counts = state.summary?.lastStatFilled ?? { iq: 0, eq: 0, fq: 0 };
  const total = (counts.iq ?? 0) + (counts.eq ?? 0) + (counts.fq ?? 0);

  if (total === 0) {
    host.append(el('p', {
      className: 'empty',
      text: 'No projects have been finished yet, so there is nothing to compare. Play a few games and this fills in.',
    }));
    return;
  }

  const band = el('div', { className: 'band', attr: { role: 'img', 'aria-label': bandLabel(counts, total) } });
  const legend = el('ul', { className: 'band-legend' });

  for (const stat of ['iq', 'eq', 'fq']) {
    const n = counts[stat] ?? 0;
    const share = (n / total) * 100;
    band.append(el('div', {
      className: `band-part stat-${stat}${n === 0 ? ' is-empty' : ''}`,
      style: { '--share': `${share}%` },
    }, [
      // The number only fits inside the band when the band is wide enough to
      // hold it, so a thin slice keeps its reading in the legend instead.
      share >= 12 ? el('span', { className: 'band-figure', text: `${Math.round(share)}%` }) : null,
    ]));

    legend.append(el('li', {}, [
      el('i', { className: `swatch stat-${stat}` }),
      el('b', { text: stat.toUpperCase() }),
      el('span', { text: `${count(n)} ${n === 1 ? 'project' : 'projects'}, ${Math.round(share)}%` }),
    ]));
  }

  host.append(band, legend);
}

function bandLabel(counts, total) {
  const parts = ['iq', 'eq', 'fq'].map((stat) => {
    const share = Math.round(((counts[stat] ?? 0) / total) * 100);
    return `${stat.toUpperCase()} ${share}%`;
  });
  return `Last stat filled across ${count(total)} finished projects. ${parts.join(', ')}.`;
}

/** One chip per project size, each carrying enough to compare it at a glance. */
function renderSizeChips() {
  const host = $('size-chips');
  clear(host);

  const bySize = new Map((state.summary?.bySize ?? []).map((row) => [row.sizeKey, row]));
  const keys = new Set(bySize.keys());
  for (const game of state.games) if (game.sizeKey) keys.add(game.sizeKey);

  const chips = [{ key: 'all', label: 'All sizes', figures: state.summary ?? {} }];
  for (const key of [...keys].sort()) {
    chips.push({ key, label: sizeLabel(key), figures: bySize.get(key) ?? { games: 0, endedPct: 0 } });
  }

  for (const chip of chips) {
    const on = state.sizeFilter === chip.key;
    const games = chip.figures.games ?? 0;
    host.append(el('button', {
      className: `size-chip${on ? ' is-on' : ''}`,
      attr: { type: 'button', 'aria-pressed': on ? 'true' : 'false' },
      on: {
        click: () => {
          state.sizeFilter = chip.key;
          render();
        },
      },
    }, [
      el('b', { text: chip.label }),
      el('span', {
        className: 'chip-figures',
        text: games === 0
          ? 'no finished games yet'
          : `${count(games)} ${games === 1 ? 'game' : 'games'}, ${round1(chip.figures.endedPct ?? 0)}% ended`,
      }),
    ]));
  }
}

/* -------------------------------------------------------------- the table */

/**
 * The columns, in one place, so a heading, the way a cell reads, the way it
 * sorts and the label the stacked phone layout shows all stay together.
 */
const COLUMNS = [
  {
    key: 'when',
    label: 'When',
    numeric: false,
    value: (game) => Date.parse(game.startedAt ?? '') || 0,
    cell: (game) => el('span', { text: whenText(game.startedAt) }),
  },
  {
    key: 'mode',
    label: 'Mode',
    numeric: false,
    value: (game) => modeText(game.mode),
    cell: (game) => el('span', { text: modeText(game.mode) }),
  },
  {
    key: 'size',
    label: 'Project size',
    numeric: false,
    value: (game) => sizeLabel(game.sizeKey),
    cell: (game) => el('span', { text: sizeLabel(game.sizeKey) }),
  },
  {
    key: 'players',
    label: 'Players',
    numeric: false,
    wide: true,
    value: (game) => playerNames(game).join(', '),
    cell: (game) => el('span', { className: 'players', text: playerNames(game).join(', ') || 'not recorded' }),
  },
  {
    key: 'rounds',
    label: 'Rounds',
    numeric: true,
    value: (game) => game.rounds ?? -1,
    cell: (game) => el('span', { text: numberOr(game.rounds) }),
  },
  {
    key: 'minutes',
    label: 'Length',
    numeric: true,
    value: (game) => game.minutes ?? -1,
    cell: (game) => el('span', { text: lengthText(game.minutes) }),
  },
  {
    key: 'projects',
    label: 'Projects',
    numeric: true,
    value: (game) => game.projectsDone ?? -1,
    cell: (game) => el('span', { text: numberOr(game.projectsDone) }),
  },
  {
    key: 'winner',
    label: 'Winner',
    numeric: false,
    value: (game) => outcome(game).sortText,
    cell: (game) => {
      const { text, won } = outcome(game);
      return el('span', { className: `outcome${won ? ' is-win' : ''}` }, [
        won ? el('img', { className: 'star', attr: { src: '/art/star.webp', alt: '' } }) : null,
        el('span', { text }),
      ]);
    },
  },
];

function gamesInView() {
  const rows = state.sizeFilter === 'all'
    ? state.games.slice()
    : state.games.filter((game) => (game.sizeKey ?? 'unknown') === state.sizeFilter);

  const column = COLUMNS.find((c) => c.key === state.sort.key) ?? COLUMNS[0];
  rows.sort((a, b) => {
    const left = column.value(a);
    const right = column.value(b);
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * state.sort.direction;
    return String(left).localeCompare(String(right)) * state.sort.direction;
  });
  return rows;
}

function renderTable() {
  const table = /** @type {HTMLTableElement} */ ($('games-table'));
  clear(table);

  const rows = gamesInView();
  const empty = rows.length === 0;
  // An empty log and an empty filter look the same but mean different things,
  // so the page says which one the reader is looking at.
  $('games-empty').textContent = state.games.length === 0
    ? 'No games have been logged yet. Play one and it will show up here.'
    : `No games in the log used ${sizeLabel(state.sizeFilter)}. Try another size.`;
  $('games-empty').hidden = !empty;
  $('tap-note').hidden = empty;
  $('games-count').textContent = empty ? '' : `${count(rows.length)} shown`;
  table.hidden = empty;
  if (empty) return;

  const head = el('thead');
  const headRow = el('tr');
  // The first heading sits over the open and close buttons and has no label of
  // its own, so screen readers are told what the column is for instead.
  headRow.append(el('th', { attr: { scope: 'col', class: 'col-toggle' } }, [
    el('span', { className: 'visually-hidden', text: 'Open a game' }),
  ]));

  for (const column of COLUMNS) {
    const sorted = state.sort.key === column.key;
    const th = el('th', {
      attr: {
        scope: 'col',
        'aria-sort': sorted ? (state.sort.direction === 1 ? 'ascending' : 'descending') : 'none',
        class: column.numeric ? 'num' : '',
      },
    }, [
      el('button', {
        className: 'sort-button',
        attr: { type: 'button' },
        on: { click: () => sortBy(column) },
      }, [
        el('span', { text: column.label }),
        el('span', { className: 'arrow', text: sorted ? (state.sort.direction === 1 ? '▲' : '▼') : '' }),
      ]),
    ]);
    headRow.append(th);
  }
  head.append(headRow);

  const body = el('tbody');
  for (const game of rows) {
    body.append(gameRow(game));
    if (state.expanded.has(game.id)) body.append(turnsRow(game));
  }

  table.append(head, body);
}

function sortBy(column) {
  if (state.sort.key === column.key) {
    state.sort.direction *= -1;
  } else {
    // Numbers and dates are most useful biggest first, words are easier to
    // find from the top of the alphabet.
    state.sort = { key: column.key, direction: column.numeric || column.key === 'when' ? -1 : 1 };
  }
  renderTable();
}

function gameRow(game) {
  const open = state.expanded.has(game.id);
  const row = el('tr', {
    className: `game-row${open ? ' is-open' : ''}`,
    on: {
      click: (event) => {
        // A click on the toggle button is already handled, and a stray click
        // on a link or a bit of selected text should not open anything.
        if (/** @type {HTMLElement} */ (event.target).closest('button, a')) return;
        toggleGame(game);
      },
    },
  });

  row.append(el('td', { className: 'col-toggle' }, [
    el('button', {
      className: 'toggle',
      attr: {
        type: 'button',
        'aria-expanded': open ? 'true' : 'false',
        'aria-label': open ? 'Hide the turns of this game' : 'Show the turns of this game',
      },
      on: { click: () => toggleGame(game) },
    }, [el('span', { className: 'chevron', attr: { 'aria-hidden': 'true' } })]),
  ]));

  for (const column of COLUMNS) {
    row.append(el('td', {
      className: column.numeric ? 'num' : '',
      attr: { 'data-label': column.label },
    }, [column.cell(game)]));
  }
  return row;
}

function toggleGame(game) {
  if (state.expanded.has(game.id)) state.expanded.delete(game.id);
  else {
    state.expanded.add(game.id);
    void ensureTurns();
  }
  renderTable();
}

/* ------------------------------------------------------- the turns of a game */

/**
 * Every turn in the log arrives as one CSV.
 *
 * There is no route for the turns of a single game, and adding one for a page
 * four people read would be more server than this needs. So the page asks for
 * turns.csv once, the first time anybody opens a game, keeps it, and reads
 * every later game out of what it already has.
 */
async function ensureTurns() {
  if (state.turnsState === 'loading' || state.turnsState === 'ready') return;
  state.turnsState = 'loading';
  renderTable();
  try {
    const [turnsCsv] = await Promise.all([
      request('/api/logs.csv?table=turns', { as: 'text' }),
      ensureCardTitles(),
    ]);
    const grouped = new Map();
    for (const turn of csvRows(turnsCsv)) {
      const id = String(turn.game_id ?? '');
      if (!grouped.has(id)) grouped.set(id, []);
      grouped.get(id).push(turn);
    }
    state.turnsByGame = grouped;
    state.turnsState = 'ready';
  } catch {
    state.turnsState = 'failed';
  }
  renderTable();
}

/** Card ids read like "class-07", which tells nobody anything. Titles do. */
async function ensureCardTitles() {
  if (state.cardTitles) return;
  const titles = new Map();
  try {
    const [experience, world] = await Promise.all([
      request('/data/experience-cards.json'),
      request('/data/changing-world-cards.json'),
    ]);
    for (const deck of Object.values(experience.decks ?? {})) {
      for (const card of deck.cards ?? []) titles.set(card.id, card.title);
    }
    for (const card of world.cards ?? []) titles.set(card.id, card.title);
  } catch {
    /* Without titles the page still shows the ids, which is the old behaviour. */
  }
  state.cardTitles = titles;
}

const TURN_COLUMNS = [
  { label: 'Round', numeric: true, read: (t) => t.round },
  { label: 'Player', numeric: false, read: (t) => t.player_name || `Seat ${Number(t.seat) + 1}` },
  { label: 'Drew', numeric: false, read: (t) => deckText(t.deck_drawn) },
  { label: 'Card', numeric: false, read: (t) => cardTitle(t.card_drawn) },
  { label: 'Into', numeric: false, read: (t) => slotText(t.slot) },
  { label: 'Cards in', numeric: true, read: (t) => t.cards_committed || '0' },
  { label: 'IQ', numeric: true, read: (t) => t.iq_added || '0' },
  { label: 'EQ', numeric: true, read: (t) => t.eq_added || '0' },
  { label: 'FQ', numeric: true, read: (t) => t.fq_added || '0' },
  { label: 'Spare', numeric: true, read: (t) => t.overshoot || '0' },
  { label: 'Seconds', numeric: true, read: (t) => t.seconds || '' },
];

function turnsRow(game) {
  const cell = el('td', { className: 'turns-cell', attr: { colspan: String(COLUMNS.length + 1) } });

  if (state.turnsState === 'loading') {
    cell.append(el('p', { className: 'empty', text: 'Reading the turns.' }));
  } else if (state.turnsState === 'failed') {
    cell.append(el('p', { className: 'empty', text: 'The turns would not load. Try Refresh at the top of the page.' }));
  } else {
    const turns = state.turnsByGame?.get(String(game.id)) ?? [];
    cell.append(turns.length === 0
      ? el('p', { className: 'empty', text: 'No turns were written down for this game.' })
      : turnsTable(turns));
  }

  return el('tr', { className: 'turns-row' }, [cell]);
}

function turnsTable(turns) {
  const table = el('table', { className: 'turns-table' });
  const head = el('tr');
  for (const column of TURN_COLUMNS) {
    head.append(el('th', { attr: { scope: 'col', class: column.numeric ? 'num' : '' }, text: column.label }));
  }
  table.append(el('thead', {}, [head]));

  const body = el('tbody');
  for (const turn of turns) {
    const row = el('tr');
    for (const column of TURN_COLUMNS) {
      row.append(el('td', {
        className: column.numeric ? 'num' : '',
        attr: { 'data-label': column.label },
        text: String(column.read(turn) ?? ''),
      }));
    }
    body.append(row);
  }
  table.append(body);
  return table;
}

/* ------------------------------------------------------------ taking it away */

/**
 * The CSV routes want the token in an Authorization header, and a plain link
 * cannot carry one. So the page fetches the file itself and hands the browser
 * the result, which saves exactly the same way a link would.
 */
async function download(table) {
  const button = document.querySelector(`#downloads [data-table="${table}"]`);
  const note = $('download-note');
  if (button) button.disabled = true;
  try {
    const text = await request(`/api/logs.csv?table=${table}`, { as: 'text' });
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const link = el('a', { attr: { href: url, download: `3q-${table}.csv` } });
    document.body.append(link);
    link.click();
    link.remove();
    // Firefox needs the url to outlive the click, so it goes a moment later.
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    note.textContent = err instanceof Error ? err.message : `The ${table} file would not download.`;
  } finally {
    if (button) button.disabled = false;
  }
}

/* ------------------------------------------------------------------- reading */

/**
 * A CSV reader, because the page is not allowed a dependency and the log
 * writes quoted cells for anything holding a comma or a quote.
 *
 * @param {string} text
 * @returns {object[]} one object per line, keyed by the heading row
 */
function csvRows(text) {
  /** @type {string[][]} */
  const lines = [];
  let line = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ',') { line.push(cell); cell = ''; }
    else if (ch === '\n') { line.push(cell); lines.push(line); line = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || line.length > 0) { line.push(cell); lines.push(line); }

  const headings = lines.shift() ?? [];
  return lines
    .filter((row) => row.length === headings.length)
    .map((row) => Object.fromEntries(headings.map((name, i) => [name, row[i]])));
}

/* ---------------------------------------------------------------- wording */

function sizeLabel(key) {
  if (!key) return 'not recorded';
  return state.sizeLabels[key] ?? key;
}

function modeText(mode) {
  if (mode === 'pass-and-play') return 'Pass and play';
  if (mode === 'online') return 'Online room';
  return mode ? String(mode) : 'not recorded';
}

function deckText(deck) {
  if (!deck) return 'nothing';
  return deck.charAt(0).toUpperCase() + deck.slice(1);
}

function slotText(slot) {
  const n = Number(slot);
  return Number.isFinite(n) && String(slot).trim() !== '' ? `Project ${n + 1}` : 'nothing';
}

function cardTitle(id) {
  if (!id) return '';
  return state.cardTitles?.get(id) ?? id;
}

/** Names come through as plain strings from pass and play, or as seats from a room. */
function playerNames(game) {
  const players = Array.isArray(game.players) ? game.players : [];
  return players.map((player) => {
    if (typeof player === 'string') return player;
    const name = player?.name ?? 'someone';
    return player?.kind === 'bot' ? `${name} (bot)` : name;
  });
}

/** What became of a game, in the words the team uses about it. */
function outcome(game) {
  if (game.abandoned) return { text: 'everyone walked away', won: false, sortText: '3 walked away' };
  if (!game.endedAt) return { text: 'still in play', won: false, sortText: '0 still in play' };
  if (!game.ended) return { text: 'ran out of rounds', won: false, sortText: '2 ran out' };
  return { text: game.winner || 'somebody', won: true, sortText: `1 ${game.winner ?? ''}` };
}

function whenText(iso) {
  const when = Date.parse(iso ?? '');
  if (Number.isNaN(when)) return 'not recorded';
  return new Date(when).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function lengthText(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes)) return 'not finished';
  if (minutes < 1) return 'under a minute';
  return `${round1(minutes)} min`;
}

function numberOr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return NOT_YET;
  return String(round1(value));
}

function round1(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10) / 10;
}

function count(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString() : '0';
}

/* -------------------------------------------------------------------- start */

$('signin-form').addEventListener('submit', signIn);
$('signout').addEventListener('click', signOut);
$('refresh').addEventListener('click', () => void refresh());
for (const table of CSV_TABLES) {
  document.querySelector(`#downloads [data-table="${table}"]`)
    ?.addEventListener('click', () => void download(table));
}

state.token = readToken();
if (!state.token) {
  showSignIn(null);
} else {
  // The token is only trusted as far as the server agrees with it, so the page
  // asks who it belongs to before showing anybody the log.
  request('/api/me')
    .then((answer) => {
      state.user = answer.user;
      return openPage();
    })
    .catch(() => {
      state.token = null;
      writeToken(null);
      showSignIn('Please sign in to read the log.');
    });
}
