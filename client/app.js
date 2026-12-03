/**
 * 3Q, the whole app.
 *
 * This file is the bit that decides which screen you are looking at and keeps
 * the rest honest. The rules live in /shared/engine, loaded straight from the
 * same files the server uses, so there is no second copy of the game to drift
 * out of step. There is no build step and no framework: the page you are
 * reading is the page that runs.
 */

import { loadDataFromWeb } from '/shared/engine/data.js';
import { DATA_BASE } from './ui/paths.js';
import { loadManifest } from './ui/cards.js';
import { createLocalGame, flushQueue, pendingCount } from './ui/local.js';
import { api, connect, serverIsThere } from './ui/net.js';
import { showLobby, showMenu, showOnline, showSetup, showSignIn } from './ui/screens.js';
import { createTable } from './ui/table.js';
import { createCoach } from './ui/tutorial.js';

const root = document.getElementById('app');
const TOKEN_KEY = '3q.token';
const NAMES_KEY = '3q.names';

/** @type {any} */ let data = null;
/** @type {any} */ let session = null;
/** @type {any} */ let table = null;
/** @type {any} */ let local = null;
/** @type {any} */ let coach = null;
/** @type {any} */ let socket = null;
/** @type {any} */ let room = null;
/** @type {any} */ let lobby = null;
let botTimer = 0;

/* ------------------------------------------------------------- start up */

async function boot() {
  root.innerHTML = '<main class="screen menu"><p class="tagline">Getting the cards out</p></main>';
  try {
    [data] = await Promise.all([loadDataFromWeb(DATA_BASE), loadManifest()]);
  } catch (err) {
    root.innerHTML = `<main class="screen sheet-screen"><div class="sheet narrow">
      <h2>The game data would not load</h2>
      <p class="sheet-note">${escapeHtml(String(err.message ?? err))}</p>
      <p class="sheet-note">If you opened the file straight off the disk, start the server instead with: node server/index.js</p>
    </div></main>`;
    return;
  }

  const saved = localStorage.getItem(TOKEN_KEY);
  if (saved) {
    try {
      const me = await api('/api/me', { token: saved });
      session = { token: saved, user: me.user };
      void flushQueue(saved);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
    }
  }
  go('menu');
}

/* --------------------------------------------------------------- router */

function go(where, payload) {
  teardownGame(where === 'menu' || where === 'leave');
  if (where === 'menu' || where === 'leave') return menu();
  if (where === 'local') return setup();
  if (where === 'tutorial') return tutorial();
  if (where === 'online') return online();
  if (where === 'lobby') return lobbyScreen(payload);
  return menu();
}

function menu() {
  const node = showMenu(root, { go });
  const waiting = pendingCount();
  if (waiting > 0) {
    const note = document.createElement('p');
    note.className = 'credit';
    note.textContent = `${waiting} finished game${waiting === 1 ? '' : 's'} waiting to be added to the playtest log.`;
    node.querySelector('.menu-foot').append(note);
    void flushQueue(session?.token).then((sent) => {
      if (sent > 0) note.textContent = `${sent} game${sent === 1 ? '' : 's'} added to the playtest log.`;
    });
  }
}

/* ------------------------------------------------------ pass and play */

function setup() {
  let remembered = null;
  try { remembered = JSON.parse(localStorage.getItem(NAMES_KEY) ?? 'null'); } catch { /* fine */ }
  showSetup(root, {
    data,
    go,
    remembered,
    onStart({ players, settings }) {
      try { localStorage.setItem(NAMES_KEY, JSON.stringify(players.map((p) => p.name))); } catch { /* fine */ }
      startLocal({ players, settings, seed: freshSeed() });
    },
  });
}

function startLocal({ players, settings, seed, withCoach = false }) {
  local = createLocalGame({ data, players, settings, seed });
  table = createTable({
    root,
    data,
    passAndPlay: true,
    onLeave: () => {
      if (!local.state.over) local.record.abandon(local.state);
      go('menu');
    },
    onAction(action) {
      let events;
      try {
        events = local.apply(action);
      } catch (err) {
        table.say(String(err.message ?? err), 2600);
        return;
      }
      coach?.saw(action.type);
      paintLocal(events);
      queueBots();
    },
  });
  paintLocal([]);
  queueBots();
  if (withCoach) {
    coach = createCoach({
      root,
      onDone(how) {
        coach = null;
        // Somebody who just learned the game and wants a proper one
        // should land where they choose the players, not in the
        // practice game they were taught on.
        if (how === 'restart') menu();
      },
    });
    coach.start();
    window.addEventListener('resize', () => coach?.refresh(), { passive: true });
  }
}

function paintLocal(events) {
  const seat = whoShouldAct(local.state);
  table.update({ ...local.view(seat), youAre: seat }, events);
  coach?.refresh();
}

/** Whose hand belongs on screen right now. */
function whoShouldAct(state) {
  const pending = state.turn.pending;
  if (pending) {
    if (pending.kind === 'discardFromHand') return pending.seat;
    return pending.waiting[0] ?? state.turn.seat;
  }
  return state.turn.seat;
}

/**
 * How long the board waits before the next bot move.
 *
 * The pause goes after a move rather than before it, so what you are waiting
 * through is the thing you just watched happen. Two seconds is a long time to
 * sit on an empty beat, so a move that changed nothing you can see, such as a
 * bot ending its turn, is not given one.
 */
const WATCH = 2000;
const BEAT = 650;
const WORTH_WATCHING = new Set(['cardDrawn', 'committed', 'projectFinished', 'traded',
  'projectReset', 'cardGiven', 'placedOnStanding', 'standingOpened', 'worldDrawn',
  'cardDiscarded', 'skipQueued', 'turnSkipped']);
function pauseAfter(events) {
  return (events ?? []).some((event) => WORTH_WATCHING.has(event.type)) ? WATCH : BEAT;
}

/** Bots in a pass and play game take their turn on a delay so you can watch. */
function queueBots(wait = BEAT) {
  clearTimeout(botTimer);
  if (!local || local.state.over) return;
  const seat = whoShouldAct(local.state);
  if (!local.isBot(seat)) return;
  botTimer = setTimeout(() => {
    if (!local || local.state.over) return;
    // The player's own moves are wrapped the same way where they are applied.
    // Unwrapped, anything that goes wrong here ends the chain in silence: no
    // further bot is ever queued, the board simply stops taking its turns,
    // and there is nothing on screen to say why. A message is not a cure, but
    // it tells the player the game is not merely slow.
    let events;
    try {
      const action = local.botMove(seat);
      if (!action) throw new Error(`${local.state.players[seat].name} has no move to make.`);
      events = local.apply(action);
    } catch (err) {
      table.say(String(err?.message ?? err), 4000);
      return;
    }
    paintLocal(events);
    queueBots(pauseAfter(events));
  }, wait);
}

/* ------------------------------------------------------------ tutorial */

function tutorial() {
  const players = [
    { id: 'you', name: 'You' },
    { id: 'b1', name: 'Mo', bot: true },
    { id: 'b2', name: 'Ada', bot: true },
    { id: 'b3', name: 'Ren', bot: true },
  ];
  startLocal({
    players,
    settings: { ...data.settings, defaultProjectSize: 'short' },
    seed: 'tutorial',
    withCoach: true,
  });
}

/* -------------------------------------------------------------- online */

async function online() {
  if (!(await serverIsThere())) {
    root.innerHTML = `<main class="screen sheet-screen"><div class="sheet narrow">
      <h2>Online rooms need the server</h2>
      <p class="sheet-note">Start it with: node server/index.js, then open the address it prints. Pass and play works without it.</p>
      <button class="primary" id="back">Back to the menu</button>
    </div></main>`;
    root.querySelector('#back').addEventListener('click', () => go('menu'));
    return;
  }
  if (!session) {
    showSignIn(root, {
      go,
      onSignedIn(result) {
        session = result;
        try { localStorage.setItem(TOKEN_KEY, result.token); } catch { /* fine */ }
        void flushQueue(result.token);
        online();
      },
    });
    return;
  }

  const view = showOnline(root, {
    go,
    session,
    onCreate: () => openSocket(() => socket.send({ t: 'createRoom', settings: data.settings })),
    onJoin: (code) => openSocket(() => socket.send({ t: 'joinRoom', code })),
  });
  window.__onlineFail = view.fail;
}

function openSocket(then) {
  if (socket) {
    then();
    return;
  }
  socket = connect({
    token: session.token,
    onStatus(status) {
      if (status === 'lost' && table) table.say('Lost the connection. Trying again.', 4000);
      if (status === 'open' && room) socket.send({ t: 'joinRoom', code: room.code });
    },
    onMessage(message) {
      if (message.t === 'welcome') {
        then();
        then = () => {};
        return;
      }
      if (message.t === 'room') {
        room = message.room;
        if (room.phase === 'playing') return;
        if (lobby && lobby.code === room.code) lobby.paint(room);
        else lobbyScreen(room);
        return;
      }
      if (message.t === 'state') {
        if (!table) {
          table = createTable({
            root,
            data,
            passAndPlay: false,
            onLeave: () => {
              socket?.send({ t: 'leaveRoom' });
              go('menu');
            },
            onAction: (action) => socket.send({ t: 'action', action }),
          });
        }
        table.update(message.state, message.events ?? []);
        return;
      }
      if (message.t === 'error') {
        if (table) table.say(message.message, 3200);
        else if (window.__onlineFail) window.__onlineFail(message.message);
      }
    },
  });
}

function lobbyScreen(next) {
  const built = showLobby(root, {
    data,
    go: (where) => {
      socket?.send({ t: 'leaveRoom' });
      room = null;
      lobby = null;
      go(where === 'leave' ? 'menu' : where);
    },
    room: next,
    session,
    send: (message) => socket.send(message),
  });
  lobby = { code: next.code, paint: built.paint };
}

/* -------------------------------------------------------------- tidying */

function teardownGame(full) {
  clearTimeout(botTimer);
  coach?.stop();
  coach = null;
  table?.destroy?.();
  table = null;
  local = null;
  if (full) {
    lobby = null;
    room = null;
    socket?.close();
    socket = null;
  }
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
