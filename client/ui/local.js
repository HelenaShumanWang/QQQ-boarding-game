/**
 * Pass and play, with no server involved at all.
 *
 * The browser runs the very same engine the server runs, so a game round the
 * kitchen table follows identical rules to a game played online, and the
 * playtest log it keeps has the same shape. If the page was served by the
 * app's own server the log is sent there when the game ends; if somebody
 * opened the files straight off a laptop it waits in local storage until
 * there is somewhere to send it.
 */

import { applyAction, createGame, viewFor } from '/shared/engine/game.js';
import { botAction } from '/shared/engine/bot.js';

const PENDING_KEY = '3q.pendingLogs';

/**
 * @param {object} options
 * @param {any} options.data
 * @param {{id: string, name: string, bot?: boolean}[]} options.players
 * @param {any} options.settings
 * @param {string} options.seed
 */
export function createLocalGame({ data, players, settings, seed, mode, onFinished }) {
  let state = createGame({ data, seed, players, settings });
  const recorder = createRecorder({
    seed, settings, players, mode: mode ?? 'pass and play', onFinished,
  });
  const bots = new Set(players.map((p, i) => (p.bot ? i : -1)).filter((i) => i >= 0));

  return {
    get state() { return state; },
    view(seat) { return viewFor(state, seat); },
    isBot(seat) { return bots.has(seat); },

    /** @returns {any[]} the events the screen should animate */
    apply(action) {
      const before = state;
      const result = applyAction(state, action, data);
      state = result.state;
      recorder.note(before, action, result.events, state, data);
      if (state.over) recorder.finish(state);
      return result.events;
    },

    /** The next action a bot seat wants to take, or null. */
    botMove(seat) {
      return botAction(state, seat, data);
    },

    record: recorder,
  };
}

/* ------------------------------------------------------------- the log */

function createRecorder({ seed, settings, players, mode, onFinished }) {
  const startedAt = new Date().toISOString();
  let turnStart = Date.now();
  /** @type {any[]} */ const turns = [];
  /** @type {any[]} */ const projects = [];
  let pendingTurn = blankTurn();

  function blankTurn() {
    return {
      deckDrawn: null, cardDrawn: null, slot: null,
      cardsCommitted: 0, iqAdded: 0, eqAdded: 0, fqAdded: 0, overshoot: 0,
    };
  }

  return {
    note(before, action, events, after, data) {
      if (action.type === 'drawCard') {
        pendingTurn.deckDrawn = action.deck;
        const drawn = events.find((e) => e.type === 'cardDrawn' || e.type === 'worldDrawn');
        pendingTurn.cardDrawn = drawn ? drawn.cardId : null;
      }
      if (action.type === 'commit') {
        pendingTurn.slot = action.slot;
        pendingTurn.cardsCommitted += action.cardIds.length;
        const added = events.find((e) => e.type === 'committed')?.added ?? {};
        pendingTurn.iqAdded += added.iq ?? 0;
        pendingTurn.eqAdded += added.eq ?? 0;
        pendingTurn.fqAdded += added.fq ?? 0;
      }
      for (const event of events) {
        if (event.type !== 'projectFinished') continue;
        pendingTurn.overshoot += event.overshoot;
        projects.push({
          projectId: event.projectId,
          round: before.round,
          partners: event.partners.map((s) => before.players[s].name),
          cards: after.finished.at(-1)?.cards ?? 0,
          overshoot: event.overshoot,
        });
      }
      if (events.some((e) => e.type === 'turnEnded') || after.over) {
        turns.push({
          round: before.round,
          seat: before.turn.seat,
          playerName: before.players[before.turn.seat].name,
          ...pendingTurn,
          seconds: Math.round((Date.now() - turnStart) / 1000),
        });
        pendingTurn = blankTurn();
        turnStart = Date.now();
      }
    },

    finish(state) {
      const champs = Array.isArray(state.winner) ? state.winner : state.winner === null ? [] : [state.winner];
      const row = {
        game: {
          seed,
          mode,
          sizeKey: settings.defaultProjectSize ?? 'kate',
          scaleJson: JSON.stringify(settings.projectSizes?.[settings.defaultProjectSize] ?? {}),
          reshuffle: Boolean(settings.reshuffleDiscards),
          starsToWin: settings.starsToWin ?? 3,
          players: players.map((p) => p.name),
          startedAt,
          endedAt: new Date().toISOString(),
          rounds: state.round,
          projectsDone: state.finished.length,
          winner: champs.map((s) => state.players[s].name).join(' and ') || null,
          ended: champs.length > 0,
          abandoned: false,
        },
        turns,
        projects,
      };
      // Where the page has somewhere better to put it, that wins. Otherwise
      // it waits in this browser until there is a server to send it to.
      if (onFinished) onFinished(row);
      else {
        queue(row);
        void flushQueue();
      }
      return row;
    },

    /** Called when somebody walks away halfway through, so the log is honest. */
    abandon(state) {
      const row = {
        game: {
          seed, mode, sizeKey: settings.defaultProjectSize ?? 'kate',
          scaleJson: JSON.stringify(settings.projectSizes?.[settings.defaultProjectSize] ?? {}),
          reshuffle: Boolean(settings.reshuffleDiscards),
          starsToWin: settings.starsToWin ?? 3,
          players: players.map((p) => p.name),
          startedAt, endedAt: new Date().toISOString(),
          rounds: state.round, projectsDone: state.finished.length,
          winner: null, ended: false, abandoned: true,
        },
        turns,
        projects,
      };
      if (onFinished) onFinished(row);
      else {
        queue(row);
        void flushQueue();
      }
      return row;
    },
  };
}

function queue(row) {
  try {
    const all = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
    all.push(row);
    localStorage.setItem(PENDING_KEY, JSON.stringify(all.slice(-40)));
  } catch {
    // A private window with storage switched off is fine. The game still
    // works, there is just nothing to send later.
  }
}

/** Send anything waiting. Quietly does nothing when there is no server. */
export async function flushQueue(token) {
  let all = [];
  try {
    all = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]');
  } catch { return 0; }
  if (all.length === 0) return 0;

  const left = [];
  for (const row of all) {
    try {
      const res = await fetch('/api/logs/upload', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(row),
      });
      if (!res.ok) left.push(row);
    } catch {
      left.push(row);
    }
  }
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(left));
  } catch { /* nothing to do */ }
  return all.length - left.length;
}

export function pendingCount() {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]').length;
  } catch { return 0; }
}
