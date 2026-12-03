/**
 * Rooms, and the one true copy of each game.
 *
 * The browser never decides anything. It asks, and this file either calls the
 * engine or says why not. That is what keeps four people on four devices
 * looking at the same table, and it is why a player cannot see anybody else's
 * hand: every state that goes out has been through `viewFor` for the seat it
 * is going to.
 *
 * A seat can hold a person or a bot, and it can switch from one to the other.
 * Somebody whose phone falls asleep keeps their seat for three minutes, and a
 * seat that nobody comes back to becomes a bot so the other three can finish
 * their game.
 */

import { randomInt } from 'node:crypto';

import { botAction, deckAverages } from '../shared/engine/bot.js';
import { STATS, applyAction, createGame, viewFor } from '../shared/engine/game.js';

/** No I and no O, because a room code gets read out loud across a table. */
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const SEAT_COUNT = 4;

/** Bots pause before they move, so a person can watch what happened. */
const BOT_DELAY = Number(process.env.BOT_DELAY_MS ?? 700);

/** How long a seat waits for someone to come back, and how long an empty room lives. */
const AWAY_LIMIT = 3 * 60 * 1000;
const EMPTY_LIMIT = 10 * 60 * 1000;
const SWEEP_EVERY = 15 * 1000;

/**
 * A full game of bots is a few hundred actions. Ten thousand means something
 * is looping, so the room stops rather than spinning the processor.
 */
const BOT_STEP_LIMIT = 10000;

const BOT_NAMES = ['Robin', 'Sam', 'Alex', 'Jules'];

/**
 * @param {object} parts
 * @param {import('../shared/engine/data.js').GameData} parts.data
 * @param {object} parts.log
 * @param {object} parts.auth
 */
export function createRoomServer({ data, log, auth }) {
  const averages = deckAverages(data);
  /** @type {Map<string, any>} */
  const rooms = new Map();

  const sweeper = setInterval(sweep, SWEEP_EVERY);
  if (typeof sweeper.unref === 'function') sweeper.unref();

  /* --------------------------------------------------------- connections */

  /** @param {import('./ws.js').WsConnection} conn */
  function onConnection(conn) {
    conn.ctx.user = null;
    conn.ctx.room = null;

    conn.on('message', (message) => {
      try {
        handle(conn, message);
      } catch (err) {
        conn.send({ t: 'error', message: err.message });
      }
    });
    conn.on('badMessage', () => {
      conn.send({ t: 'error', message: 'The server could not read that message.' });
    });
    conn.on('close', () => {
      if (conn.ctx.room) part(conn, false);
    });
  }

  function handle(conn, message) {
    const kind = message.t;
    if (kind === 'hello') return hello(conn, message);
    if (kind === 'ping') return conn.send({ t: 'pong' });
    if (!conn.ctx.user) throw new Error('Please sign in before doing anything else.');

    switch (kind) {
      case 'createRoom': return createRoom(conn, message);
      case 'joinRoom': return joinRoom(conn, message);
      case 'leaveRoom': return part(conn, true);
      case 'takeSeat': return takeSeat(conn, message);
      case 'addBot': return addBot(conn, message);
      case 'removeBot': return removeBot(conn, message);
      case 'updateSettings': return updateSettings(conn, message);
      case 'startGame': return startGame(conn);
      case 'action': return playAction(conn, message);
      default: throw new Error('The server does not know that message.');
    }
  }

  function hello(conn, message) {
    const user = auth.userForToken(message.token);
    if (!user) {
      conn.send({ t: 'error', message: 'That sign in has run out. Please sign in again.' });
      conn.close(4001, 'Please sign in again');
      return;
    }
    conn.ctx.user = user;
    conn.send({ t: 'welcome', user });

    // Somebody who reloads the page, or whose phone went to sleep, lands back
    // in the room they were already sitting in.
    const room = roomHolding(user.id);
    if (!room) return;
    const chair = room.seats.find((seat) => seat.userId === user.id);
    if (chair) {
      chair.away = false;
      chair.awaySince = null;
    }
    attach(conn, room);
    broadcastRoom(room);
    if (room.state) sendState(conn, room, []);
    scheduleBot(room);
  }

  /* --------------------------------------------------------------- rooms */

  function createRoom(conn, message) {
    const room = {
      code: freshCode(),
      hostUserId: conn.ctx.user.id,
      settings: cleanSettings(message.settings, defaultSettings()),
      phase: 'lobby',
      seats: Array.from({ length: SEAT_COUNT }, (unused, seat) => emptyChair(seat)),
      state: null,
      gameId: null,
      turnRecord: null,
      conns: new Set(),
      botTimer: null,
      botSteps: 0,
      emptySince: null,
      createdAt: Date.now(),
    };
    rooms.set(room.code, room);
    attach(conn, room);
    // The host sits down straight away, because they are plainly playing.
    sit(room, 0, conn.ctx.user);
    broadcastRoom(room);
  }

  function joinRoom(conn, message) {
    const code = String(message.code ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    const room = rooms.get(code);
    if (!room) throw new Error('No room has that code. Check the letters and try again.');

    attach(conn, room);
    const chair = room.seats.find((seat) => seat.userId === conn.ctx.user.id);
    if (chair) {
      chair.away = false;
      chair.awaySince = null;
    }
    broadcastRoom(room);
    if (room.state) sendState(conn, room, []);
    scheduleBot(room);
  }

  /** Attach a connection to a room, leaving whatever room it was in before. */
  function attach(conn, room) {
    if (conn.ctx.room && conn.ctx.room !== room) part(conn, true);
    conn.ctx.room = room;
    room.conns.add(conn);
    room.emptySince = null;
  }

  /**
   * Leave a room, either on purpose or because the socket dropped.
   *
   * Walking out of a game on purpose hands the seat to a bot, so the other
   * three can carry on. A dropped socket does not: that seat is held open for
   * three minutes first.
   */
  function part(conn, deliberate) {
    const room = conn.ctx.room;
    if (!room) return;
    conn.ctx.room = null;
    room.conns.delete(conn);

    const seat = seatOf(room, conn);
    if (seat !== null) {
      const chair = room.seats[seat];
      if (room.phase === 'lobby') {
        room.seats[seat] = emptyChair(seat);
      } else if (deliberate) {
        handToBot(room, seat, chair.name);
      } else {
        chair.away = true;
        chair.awaySince = Date.now();
      }
    }

    if (room.hostUserId === conn.ctx.user?.id) passHost(room);
    if (room.conns.size === 0) room.emptySince = Date.now();
    broadcastRoom(room);
    scheduleBot(room);
  }

  /* --------------------------------------------------------------- seats */

  function takeSeat(conn, message) {
    const room = needRoom(conn);
    if (room.phase === 'playing') throw new Error('This game has already started.');
    const seat = seatNumber(message.seat);
    const chair = room.seats[seat];
    if (chair.kind !== 'empty' && chair.userId !== conn.ctx.user.id) {
      throw new Error('Somebody is already in that seat.');
    }
    const old = seatOf(room, conn);
    if (old !== null) room.seats[old] = emptyChair(old);
    sit(room, seat, conn.ctx.user);
    broadcastRoom(room);
  }

  function addBot(conn, message) {
    const room = needHost(conn);
    if (room.phase === 'playing') throw new Error('This game has already started.');
    const seat = seatNumber(message.seat);
    if (room.seats[seat].kind !== 'empty') throw new Error('That seat is taken.');
    handToBot(room, seat, BOT_NAMES[seat]);
    broadcastRoom(room);
  }

  function removeBot(conn, message) {
    const room = needHost(conn);
    if (room.phase === 'playing') throw new Error('This game has already started.');
    const seat = seatNumber(message.seat);
    if (room.seats[seat].kind !== 'bot') throw new Error('There is no bot in that seat.');
    room.seats[seat] = emptyChair(seat);
    broadcastRoom(room);
  }

  function updateSettings(conn, message) {
    const room = needHost(conn);
    if (room.phase === 'playing') throw new Error('The settings are fixed once the game starts.');
    room.settings = cleanSettings(message.settings, room.settings);
    broadcastRoom(room);
  }

  function sit(room, seat, user) {
    room.seats[seat] = {
      seat, kind: 'human', name: user.name, userId: user.id, away: false, awaySince: null, wasHuman: false,
    };
  }

  function handToBot(room, seat, name) {
    room.seats[seat] = {
      seat, kind: 'bot', name: name ?? BOT_NAMES[seat], userId: null, away: false, awaySince: null, wasHuman: true,
    };
  }

  function emptyChair(seat) {
    return { seat, kind: 'empty', name: null, userId: null, away: false, awaySince: null, wasHuman: false };
  }

  /** Give the room to somebody who is still here, so the lobby is not stuck. */
  function passHost(room) {
    const next = [...room.conns].find((conn) => conn.ctx.user);
    room.hostUserId = next ? next.ctx.user.id : room.hostUserId;
  }

  /* ---------------------------------------------------------------- play */

  function startGame(conn) {
    const room = needHost(conn);
    if (room.phase === 'playing') throw new Error('The game is already running.');
    if (room.seats.some((seat) => seat.kind === 'empty')) {
      throw new Error('All four seats need somebody in them first.');
    }

    const seed = room.settings.seed || `${room.code}-${Date.now().toString(36)}`;
    room.state = createGame({
      data,
      seed,
      players: room.seats.map((seat) => ({ id: seat.userId ? `u${seat.userId}` : `bot${seat.seat}`, name: seat.name })),
      settings: {
        defaultProjectSize: room.settings.sizeKey,
        starsToWin: room.settings.starsToWin,
        maxRounds: room.settings.maxRounds,
        reshuffleDiscards: room.settings.reshuffleDiscards,
      },
    });
    room.phase = 'playing';
    room.botSteps = 0;
    room.gameId = log.startGame({
      seed,
      mode: 'online',
      sizeKey: room.settings.sizeKey,
      scale: room.state.scale,
      reshuffle: room.settings.reshuffleDiscards,
      starsToWin: room.settings.starsToWin,
      players: room.seats.map((seat) => ({ seat: seat.seat, name: seat.name, kind: seat.kind })),
    });
    openTurnRecord(room, room.state.turn.seat, room.state.round);

    broadcastRoom(room);
    // The engine has no event for the deal, and the screen wants a cue to
    // animate the first turn from, so the room makes one.
    broadcastState(room, [{ type: 'turnStarted', seat: room.state.turn.seat, round: room.state.round }]);
    scheduleBot(room);
  }

  function playAction(conn, message) {
    const room = needRoom(conn);
    if (room.phase !== 'playing' || !room.state) throw new Error('There is no game running in this room.');
    const seat = seatOf(room, conn);
    if (seat === null) throw new Error('You are watching this game, so you cannot play a card.');

    const action = { ...(message.action ?? {}) };
    if (action.seat === undefined || action.seat === null) action.seat = seat;
    if (action.seat !== seat) throw new Error('You can only play from your own seat.');

    try {
      step(room, action);
    } catch (err) {
      // Nothing changed, so only the person who asked hears about it.
      conn.send({ t: 'error', message: err.message });
      return;
    }
    scheduleBot(room);
  }

  /**
   * Put one action through the engine and tell everybody what happened.
   * Throws when the engine refuses, in which case the room is untouched.
   */
  function step(room, action) {
    // Which stat the project was still short of, noted before the card goes
    // in, because afterwards the gap it filled is gone.
    const lastStat = action.type === 'commit' ? onlyMissingStat(room.state.slots[action.slot]) : null;
    const next = applyAction(room.state, action, data);
    room.state = next.state;
    recordEvents(room, next.events, lastStat);
    broadcastState(room, next.events);
    return next.events;
  }

  /* ---------------------------------------------------------------- bots */

  /** The first seat holding a bot that owes a move, or null. */
  function botToMove(room) {
    const state = room.state;
    if (!state || state.over) return null;
    const pending = state.turn.pending;
    if (pending) {
      // While a Changing World card is open, several seats owe an answer, and
      // the bots among them can answer while the people are still thinking.
      if (pending.kind === 'discardFromHand') {
        return room.seats[pending.seat].kind === 'bot' ? pending.seat : null;
      }
      return pending.waiting.find((seat) => room.seats[seat].kind === 'bot') ?? null;
    }
    return room.seats[state.turn.seat].kind === 'bot' ? state.turn.seat : null;
  }

  function scheduleBot(room) {
    if (room.botTimer || room.phase !== 'playing') return;
    if (room.conns.size === 0) return;            // nobody is watching, so nothing needs to happen
    if (botToMove(room) === null) return;
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      takeBotTurn(room);
    }, BOT_DELAY);
  }

  function takeBotTurn(room) {
    const seat = botToMove(room);
    if (seat === null) return;

    room.botSteps += 1;
    if (room.botSteps > BOT_STEP_LIMIT) {
      announce(room, 'The bots have stopped, because this game is going round in circles.');
      return;
    }

    const action = botAction(room.state, seat, data, { averages });
    if (!action) return;
    try {
      step(room, action);
    } catch (err) {
      // A bot that cannot move would otherwise try the same thing forever.
      announce(room, `${room.seats[seat].name} got stuck: ${err.message}`);
      return;
    }
    scheduleBot(room);
  }

  /* ------------------------------------------------------------- the log */

  function openTurnRecord(room, seat, round) {
    room.turnRecord = {
      round,
      seat,
      playerName: room.state.players[seat].name,
      deckDrawn: null,
      cardDrawn: null,
      slot: null,
      cardsCommitted: 0,
      iqAdded: 0,
      eqAdded: 0,
      fqAdded: 0,
      overshoot: 0,
      startedAt: Date.now(),
    };
  }

  function closeTurnRecord(room) {
    const record = room.turnRecord;
    if (!record) return;
    room.turnRecord = null;
    log.recordTurn(room.gameId, {
      ...record,
      seconds: Math.round((Date.now() - record.startedAt) / 100) / 10,
    });
  }

  /**
   * Turn the engine's events into log rows. The turn row is built up as the
   * turn goes along and written when the turn ends, so one row covers the
   * whole turn even when a Changing World card sent it back to the deck.
   */
  function recordEvents(room, events, lastStat) {
    for (const event of events) {
      const record = room.turnRecord;
      switch (event.type) {
        case 'cardDrawn':
          // Cards everybody drew from a Changing World card are not this
          // player's draw for the turn.
          if (record && !event.fromWorld && event.seat === record.seat) {
            record.deckDrawn = event.deck;
            record.cardDrawn = event.cardId;
          }
          break;
        case 'committed':
          if (record && event.seat === record.seat) {
            record.slot = event.slot;
            record.cardsCommitted += event.cardIds.length;
            record.iqAdded += event.added.iq;
            record.eqAdded += event.added.eq;
            record.fqAdded += event.added.fq;
          }
          break;
        case 'projectFinished': {
          if (record) record.overshoot += event.overshoot;
          const done = room.state.finished[room.state.finished.length - 1];
          log.recordProject(room.gameId, {
            projectId: event.projectId,
            round: done?.round ?? room.state.round,
            partners: event.partners,
            cards: done?.cards ?? 0,
            overshoot: event.overshoot,
            lastStat,
          });
          break;
        }
        case 'turnEnded':
          closeTurnRecord(room);
          break;
        case 'turnStarted':
          openTurnRecord(room, event.seat, event.round);
          break;
        case 'gameOver':
          closeTurnRecord(room);
          finishGame(room, Boolean(event.ranOut));
          break;
        default:
          break;
      }
    }
  }

  function finishGame(room, ranOut) {
    const state = room.state;
    room.phase = 'over';
    clearTimeout(room.botTimer);
    room.botTimer = null;
    log.finishGame(room.gameId, {
      rounds: state.round,
      projectsDone: state.finished.length,
      winner: winnerName(state),
      ended: state.winner !== null && !ranOut,
      abandoned: false,
    });
  }

  function winnerName(state) {
    if (state.winner === null || state.winner === undefined) return 'none';
    const seats = Array.isArray(state.winner) ? state.winner : [state.winner];
    return seats.map((seat) => state.players[seat].name).join(' and ');
  }

  /* ------------------------------------------------------------- sending */

  function roomView(room, conn) {
    return {
      code: room.code,
      phase: room.phase,
      youAre: seatOf(room, conn),
      isHost: conn.ctx.user?.id === room.hostUserId,
      settings: room.settings,
      sizes: sizeChoices(),
      seats: room.seats.map((seat) => ({
        seat: seat.seat,
        kind: seat.kind,
        name: seat.name,
        away: seat.away,
      })),
      canStart: room.phase !== 'playing' && room.seats.every((seat) => seat.kind !== 'empty'),
      watching: [...room.conns].filter((other) => seatOf(room, other) === null).length,
    };
  }

  function broadcastRoom(room) {
    for (const conn of room.conns) conn.send({ t: 'room', room: roomView(room, conn) });
  }

  function sendState(conn, room, events) {
    conn.send({ t: 'state', state: viewFor(room.state, seatOf(room, conn)), events });
  }

  function broadcastState(room, events) {
    for (const conn of room.conns) sendState(conn, room, events);
  }

  function announce(room, message) {
    for (const conn of room.conns) conn.send({ t: 'error', message });
  }

  /* ------------------------------------------------------------ cleaning */

  /**
   * Once every fifteen seconds: hand away seats to bots, and forget rooms
   * nobody came back to.
   */
  function sweep() {
    const now = Date.now();
    for (const room of [...rooms.values()]) {
      let changed = false;
      for (const chair of room.seats) {
        if (!chair.away || !chair.awaySince || now - chair.awaySince < AWAY_LIMIT) continue;
        if (room.phase === 'lobby') room.seats[chair.seat] = emptyChair(chair.seat);
        else handToBot(room, chair.seat, chair.name);
        changed = true;
      }
      if (changed) {
        broadcastRoom(room);
        scheduleBot(room);
      }

      if (room.conns.size > 0) {
        room.emptySince = null;
        continue;
      }
      room.emptySince = room.emptySince ?? now;
      if (now - room.emptySince > EMPTY_LIMIT) closeRoom(room);
    }
  }

  /** Forget a room. A game that was still running is written down as abandoned. */
  function closeRoom(room) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
    if (room.phase === 'playing' && room.state) {
      log.finishGame(room.gameId, {
        rounds: room.state.round,
        projectsDone: room.state.finished.length,
        winner: 'none',
        ended: false,
        abandoned: true,
      });
    }
    for (const conn of room.conns) conn.ctx.room = null;
    rooms.delete(room.code);
  }

  function stop() {
    clearInterval(sweeper);
    for (const room of [...rooms.values()]) closeRoom(room);
  }

  /* --------------------------------------------------------------- small */

  function needRoom(conn) {
    if (!conn.ctx.room) throw new Error('You are not in a room yet.');
    return conn.ctx.room;
  }

  function needHost(conn) {
    const room = needRoom(conn);
    if (room.hostUserId !== conn.ctx.user.id) throw new Error('Only the person who made the room can do that.');
    return room;
  }

  function seatOf(room, conn) {
    const id = conn.ctx.user?.id;
    if (id === undefined || id === null) return null;
    const chair = room.seats.find((seat) => seat.kind === 'human' && seat.userId === id);
    return chair ? chair.seat : null;
  }

  function roomHolding(userId) {
    for (const room of rooms.values()) {
      if (room.seats.some((seat) => seat.kind === 'human' && seat.userId === userId)) return room;
    }
    return null;
  }

  function freshCode() {
    for (let tries = 0; tries < 2000; tries += 1) {
      let code = '';
      for (let i = 0; i < 4; i += 1) code += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
      if (!rooms.has(code)) return code;
    }
    throw new Error('Every room code is taken right now. Please try again in a minute.');
  }

  function defaultSettings() {
    return {
      sizeKey: data.settings.defaultProjectSize,
      starsToWin: data.settings.starsToWin,
      maxRounds: data.settings.maxRounds,
      reshuffleDiscards: data.settings.reshuffleDiscards !== false,
      seed: '',
    };
  }

  /** The size settings the lobby offers, straight out of data/settings.json. */
  function sizeChoices() {
    return Object.entries(data.settings.projectSizes).map(([key, size]) => ({
      key,
      label: size.label ?? key,
      blurb: size.blurb ?? '',
    }));
  }

  function cleanSettings(wanted, current) {
    const next = { ...current };
    if (wanted && typeof wanted === 'object') {
      if (wanted.sizeKey !== undefined) {
        const key = String(wanted.sizeKey);
        if (!data.settings.projectSizes[key]) throw new Error('There is no project size with that name.');
        next.sizeKey = key;
      }
      if (wanted.starsToWin !== undefined) next.starsToWin = whole(wanted.starsToWin, 1, 10, next.starsToWin);
      if (wanted.maxRounds !== undefined) next.maxRounds = whole(wanted.maxRounds, 5, 200, next.maxRounds);
      if (wanted.reshuffleDiscards !== undefined) next.reshuffleDiscards = Boolean(wanted.reshuffleDiscards);
      // A seed given by hand deals the same game again, which is how the team
      // plays the same hand twice with two different size settings.
      if (wanted.seed !== undefined) next.seed = String(wanted.seed).trim().slice(0, 40);
    }
    return next;
  }

  return { onConnection, stop, rooms };
}

/* -------------------------------------------------------------- helpers */

function seatNumber(value) {
  const seat = Number(value);
  if (!Number.isInteger(seat) || seat < 0 || seat >= SEAT_COUNT) throw new Error('There is no seat with that number.');
  return seat;
}

function whole(value, low, high, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(high, Math.max(low, n));
}

/** The one stat a project is still short of, or null when it is short of none or several. */
function onlyMissingStat(slot) {
  if (!slot || !slot.need) return null;
  const missing = STATS.filter((stat) => slot.have[stat] < slot.need[stat]);
  return missing.length === 1 ? missing[0] : null;
}
