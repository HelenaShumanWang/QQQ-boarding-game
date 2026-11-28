/**
 * 3Q as a private page on claude.ai.
 *
 * The same engine, the same table and the same art as the full app. What is
 * missing is the server, so there are no online rooms here: a room needs a
 * machine in the middle holding the one true game and keeping four hands
 * apart. Instead this copy offers the two things one person can do on their
 * own, which is what a playtester opening a link actually needs: play a
 * table of four by passing the device round, or play against three bots.
 *
 * Every finished game is written down in the browser that played it, and the
 * menu offers to copy the lot out, so a playtester can paste the real numbers
 * into the shared doc instead of trying to remember how long it took. The
 * copy covers the same ground as the log the full app keeps on its server:
 * the setting played, how many rounds, how many projects, who won.
 */

import { loadDataFromWeb } from '/shared/engine/data.js';
import { loadManifest } from './client/ui/cards.js';
import { createLocalGame } from './client/ui/local.js';
import { DATA_BASE } from './client/ui/paths.js';
import { settingsBlock } from './client/ui/screens.js';
import { createTable } from './client/ui/table.js';
import { createCoach } from './client/ui/tutorial.js';

const root = document.getElementById('app');
const NAMES_KEY = '3q.names';
const SPARE_KEY = '3q.unsentGames';

/** @type {any} */ let data = null;
/** @type {any} */ let table = null;
/** @type {any} */ let local = null;
/** @type {any} */ let coach = null;
/** The seat whose hand stays on screen, when only one person is playing. */
/** @type {number|null} */ let soloSeat = null;
let botTimer = 0;

/* ------------------------------------------------------------- start up */

async function boot() {
  root.innerHTML = '<main class="screen menu"><p class="tagline">Getting the cards out</p></main>';
  try {
    [data] = await Promise.all([loadDataFromWeb(DATA_BASE), loadManifest()]);
  } catch (err) {
    root.innerHTML = `<main class="screen sheet-screen"><div class="sheet narrow">
      <h2>The cards would not load</h2>
      <p class="sheet-note">${escapeHtml(String(err?.message ?? err))}</p>
    </div></main>`;
    return;
  }
  menu();
}

/**
 * Could this browser take part in an online room, if one existed?
 *
 * An online room would keep the game in the artifact's shared store, and
 * claude.ai only lets some viewers write there: the owner, people invited as
 * editors, and members of the owning organization. Somebody who opened a
 * public link from outside it can read but never write, and no amount of code
 * changes that. So before anyone builds online rooms, this asks the question
 * and shows the answer, because it has to be answered on a playtester's own
 * machine rather than on ours.
 */
async function checkOnlineAbility() {
  const panel = document.querySelector('.playtest-note');
  if (!panel) return;
  let verdict = null;
  try {
    const user = await window.claude?.use?.('user');
    verdict = (await user?.can?.('data.write')) ?? null;
  } catch {
    verdict = null;
  }
  // Only say something once there is something to say.
  if (verdict === null) return;
  const line = el('p', 'small');
  line.innerHTML = verdict
    ? 'Online rooms are not built yet. Good news though: this account <b>could</b> '
      + 'play in one. Worth saying so in your feedback.'
    : 'Online rooms are not built yet, and this account <b>could not</b> play in one '
      + 'even once they are, because it can open the page but not write to it. '
      + 'Please say so in your feedback, it decides whether they get built at all.';
  panel.append(line);
}

/* ------------------------------------------------------------------ menu */

function menu() {
  teardown();
  const screen = el('main', 'screen menu');

  const head = el('header', 'menu-head');
  head.append(el('h1', 'wordmark', '3Q'));
  head.append(el('p', 'tagline',
    'Build your IQ, EQ and FQ, then finish projects with the people beside you. Nobody wins alone.'));
  screen.append(head);

  const cards = el('div', 'menu-cards');
  cards.append(choice('Pass and play', 'Four of you, one device. The screen covers up between turns.', () => setup(false)));
  cards.append(choice('Play against three bots', 'On your own. The quickest way to see a whole game.', () => setup(true)));
  cards.append(choice('How to play', 'A short walk through one turn, on a real game. Two minutes.', tutorial));
  screen.append(cards);

  const note = el('section', 'playtest-note');
  note.append(el('h2', null, 'If you are here to playtest'));
  note.append(el('p', null,
    'Play a game or two, then write what you noticed in the shared doc. The things the team is stuck on:'));
  const list = document.createElement('ul');
  for (const line of [
    'Did the game end, and did it take too long or too little?',
    'Was it ever unclear whose turn it was, or which project you could reach?',
    'Did holding cards back feel like a real choice, or obvious either way?',
    'Did finishing a project with your neighbour feel like working together?',
    'Anything on screen you had to read twice.',
  ]) {
    const li = document.createElement('li');
    li.textContent = line;
    list.append(li);
  }
  note.append(list);
  note.append(el('p', 'small',
    'Try it once at Kate’s numbers and once at the short game, which you pick on the next screen. '
    + 'They play very differently and that difference is the thing under test.'));
  screen.append(note);
  void checkOnlineAbility();

  const foot = el('footer', 'menu-foot');
  foot.append(el('span', 'credit',
    'A game by Kate Morgan, Shuman Wang, Yuanzhe Dong and Xi Liu, for Stanford CS 498D. Art by Kate Morgan.'));
  const spare = unsentCount();
  if (spare > 0) {
    const row = el('p', 'credit');
    row.textContent = `${spare} finished game${spare === 1 ? '' : 's'} saved in this browser. `;
    const copy = document.createElement('button');
    copy.className = 'link-button';
    copy.textContent = 'Copy the numbers to paste into the doc';
    copy.addEventListener('click', copyUnsent);
    row.append(copy);
    foot.append(row);
  }
  screen.append(foot);

  root.replaceChildren(screen);
}

function choice(title, note, onClick) {
  const b = document.createElement('button');
  b.className = 'big-choice';
  b.append(el('span', 'big-choice-title', title), el('span', 'big-choice-note', note));
  b.addEventListener('click', onClick);
  return b;
}

/* ----------------------------------------------------------------- setup */

function setup(withBots) {
  teardown();
  const screen = el('main', 'screen sheet-screen');
  const back = document.createElement('button');
  back.id = 'back';
  back.className = 'back';
  back.textContent = 'Back';
  back.addEventListener('click', menu);
  screen.append(back);

  const sheet = el('div', 'sheet');
  sheet.append(el('h2', null, withBots ? 'Play against three bots' : 'Pass and play'));
  sheet.append(el('p', 'sheet-note', withBots
    ? 'You sit at the bottom of the board. The other three play themselves, a little slowly so you can watch what they do.'
    : 'Four players share this device. Between turns the screen covers up, so nobody sees the next hand.'));

  let remembered = null;
  try { remembered = JSON.parse(localStorage.getItem(NAMES_KEY) ?? 'null'); } catch { /* fine */ }
  const fallback = withBots ? ['You', 'Mo', 'Ada', 'Ren'] : (remembered ?? ['Kate', 'Shuman', 'Yuanzhe', 'Xi']);

  const grid = el('div', 'field-grid');
  const inputs = [];
  const seats = withBots ? 1 : 4;
  for (let i = 0; i < seats; i += 1) {
    const label = el('label', 'field');
    label.append(el('span', null, withBots ? 'Your name' : `Seat ${i + 1}${i === 0 ? ', goes first' : ''}`));
    const input = document.createElement('input');
    input.id = `seat-${i}`;
    input.value = fallback[i] ?? `Player ${i + 1}`;
    input.maxLength = 18;
    label.append(input);
    grid.append(label);
    inputs.push(input);
  }
  sheet.append(grid);

  let settings = { ...data.settings };
  sheet.append(settingsBlock(data, settings, (next) => { settings = next; }));

  const start = document.createElement('button');
  start.id = 'start';
  start.className = 'primary';
  start.textContent = 'Start the game';
  start.addEventListener('click', () => {
    const players = Array.from({ length: 4 }, (unused, i) => ({
      id: `p${i}`,
      name: (inputs[i]?.value ?? fallback[i] ?? `Player ${i + 1}`).trim() || `Player ${i + 1}`,
      bot: withBots && i > 0,
    }));
    if (!withBots) {
      try { localStorage.setItem(NAMES_KEY, JSON.stringify(players.map((p) => p.name))); } catch { /* fine */ }
    }
    play({ players, settings, withBots });
  });
  sheet.append(start);
  screen.append(sheet);
  root.replaceChildren(screen);
}

/* ------------------------------------------------------------------ play */

function play({ players, settings, withBots, withCoach = false }) {
  soloSeat = withBots ? 0 : null;
  local = createLocalGame({
    data,
    players,
    settings,
    seed: freshSeed(),
    mode: withBots ? 'against bots' : 'pass and play',
    onFinished: keep,
  });
  table = createTable({
    root,
    data,
    passAndPlay: !withBots,
    onLeave: () => {
      if (!local.state.over) local.record.abandon(local.state);
      menu();
    },
    onAction(action) {
      let events;
      try {
        events = local.apply(action);
      } catch (err) {
        table.say(String(err?.message ?? err), 2600);
        return;
      }
      coach?.saw(action.type);
      paint(events);
      queueBots();
    },
  });
  paint([]);
  queueBots();
  if (withCoach) {
    coach = createCoach({ root, onDone: () => { coach = null; } });
    coach.start();
    window.addEventListener('resize', () => coach?.refresh(), { passive: true });
  }
}

function paint(events) {
  // With three bots the device never leaves one pair of hands, so the screen
  // stays on that seat. Passing it round is the other mode's job.
  const seat = soloSeat ?? whoShouldAct(local.state);
  table.update({ ...local.view(seat), youAre: seat }, events);
  coach?.refresh();
}

function whoShouldAct(state) {
  const pending = state.turn.pending;
  if (pending) {
    if (pending.kind === 'discardFromHand') return pending.seat;
    return pending.waiting[0] ?? state.turn.seat;
  }
  return state.turn.seat;
}

function queueBots() {
  clearTimeout(botTimer);
  if (!local || local.state.over) return;
  const seat = whoShouldAct(local.state);
  if (!local.isBot(seat)) return;
  botTimer = setTimeout(() => {
    if (!local || local.state.over) return;
    const action = local.botMove(seat);
    if (!action) return;
    const events = local.apply(action);
    paint(events);
    queueBots();
  }, 800);
}

function tutorial() {
  teardown();
  play({
    players: [
      { id: 'you', name: 'You' },
      { id: 'b1', name: 'Mo', bot: true },
      { id: 'b2', name: 'Ada', bot: true },
      { id: 'b3', name: 'Ren', bot: true },
    ],
    settings: { ...data.settings, defaultProjectSize: 'short' },
    withBots: true,
    withCoach: true,
  });
}

/* ----------------------------------------------------- the playtest log */

/**
 * Write a finished game down in this browser. Nothing leaves the device on
 * its own: the menu offers to copy the games out, and the person decides
 * whether to paste them anywhere.
 * @param {any} row
 */
function keep(row) {
  if (!row) return;
  const record = {
    ...row.game,
    turns: row.turns.slice(0, 200),
    projects: row.projects,
    recordedAt: new Date().toISOString(),
    where: 'shared page',
  };
  try {
    const all = JSON.parse(localStorage.getItem(SPARE_KEY) ?? '[]');
    all.push(record);
    localStorage.setItem(SPARE_KEY, JSON.stringify(all.slice(-30)));
  } catch { /* a private window cannot keep it, and that is all right */ }
}

function unsentCount() {
  try {
    return JSON.parse(localStorage.getItem(SPARE_KEY) ?? '[]').length;
  } catch { return 0; }
}

async function copyUnsent() {
  let text = '';
  try { text = localStorage.getItem(SPARE_KEY) ?? '[]'; } catch { return; }
  try {
    await navigator.clipboard.writeText(text);
    alertish('Copied. Paste it into the shared doc.');
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.className = 'spill';
    box.readOnly = true;
    document.querySelector('.menu-foot')?.append(box);
    box.select();
  }
}

function alertish(text) {
  const note = el('p', 'credit', text);
  document.querySelector('.menu-foot')?.append(note);
  setTimeout(() => note.remove(), 4000);
}

/* --------------------------------------------------------------- helpers */

function teardown() {
  clearTimeout(botTimer);
  soloSeat = null;
  coach?.stop();
  coach = null;
  table?.destroy?.();
  table = null;
  local = null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function freshSeed() {
  const bytes = new Uint32Array(2);
  crypto.getRandomValues(bytes);
  return `${bytes[0].toString(36)}${bytes[1].toString(36)}`;
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

window.addEventListener('beforeunload', () => {
  if (local && !local.state.over) local.record.abandon(local.state);
});

boot();
