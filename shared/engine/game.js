/**
 * The rules of 3Q, as one pure function.
 *
 * Nothing in this file touches the network, the screen or the clock. A game is
 * a plain object, and `applyAction` returns the next object plus a list of
 * things that just happened for the screen to animate. The same code runs in
 * three places:
 *
 *   the browser, for a pass and play game on one device
 *   the server, as the only authority for an online room
 *   the simulator, playing thousands of games to check the numbers
 *
 * Because it is pure and seeded, a game is fully described by its seed and the
 * actions taken, so any playtest can be replayed exactly.
 */

import { makeRng, next, shuffle } from './rng.js';

export const DECKS = /** @type {const} */ (['class', 'research', 'social']);
export const STATS = /** @type {const} */ (['iq', 'eq', 'fq']);

/* ------------------------------------------------------------------ setup */

/**
 * Deal a new game.
 *
 * @param {object} options
 * @param {import('./data.js').GameData} options.data card text and numbers
 * @param {string|number} options.seed anything; the same seed deals the same game
 * @param {{id: string, name: string}[]} options.players seated in order, clockwise
 * @param {Partial<Settings>} [options.settings] overrides for this room
 * @returns {GameState}
 */
export function createGame({ data, seed, players, settings = {} }) {
  const rules = { ...data.settings, ...settings };
  const scale = resolveScale(rules);
  const rng = makeRng(seed);

  /** @type {GameState['decks']} */
  const decks = /** @type {any} */ ({});
  for (const deck of DECKS) {
    decks[deck] = {
      draw: shuffle(rng, data.decks[deck].cards.map((c) => c.id)),
      discard: [],
    };
  }

  // The Changing World cards live inside the experience decks, the way they do
  // on the table, each in the deck its own data says, and then shuffled in so
  // nobody knows when it is coming.
  //
  // Which deck is fixed rather than picked per game, because a printed card
  // has one back and so lives in one deck for good: a card that turns up in
  // the Class deck one game and the Social deck the next cannot be printed
  // at all without giving itself away from behind. A card with no deck named
  // still gets one at random rather than being left out of the game, and a
  // test catches the omission before anybody plays it.
  for (const card of data.changingWorld) {
    const deck = DECKS.includes(card.deck)
      ? card.deck
      : DECKS[Math.floor(next(rng) * DECKS.length)];
    decks[deck].draw.push(card.id);
    shuffle(rng, decks[deck].draw);
  }

  const projectDraw = shuffle(rng, data.projects.map((p) => p.id));

  /** @type {GameState} */
  const state = {
    version: 1,
    seed: String(seed),
    rng,
    rules,
    scale,
    round: 1,
    ranOut: false,
    leaders: [],
    startingSeat: 0,
    turn: { seat: 0, phase: 'draw', drawnCardId: null, pending: null, committedSlot: null, worldCardId: null },
    players: players.map((p, seat) => ({
      id: p.id,
      name: p.name,
      seat,
      hand: [],
      stars: 0,
      skipNextTurn: false,
    })),
    decks,
    projectDraw,
    projectDiscard: [],
    slots: [],
    // Changing World cards that did not settle when they were drawn and are
    // sitting on the table collecting cards. See the 'standing' effect.
    standing: [],
    finished: [],
    winner: null,
    // The id of the card somebody won with, when the win came out of a card
    // rather than out of three stars. See Winner's Dilemma.
    wonWith: null,
    over: false,
    log: [],
  };

  // One project between every pair of neighbours, so slot i is shared by the
  // player in seat i and the player in seat i + 1.
  for (let i = 0; i < players.length; i += 1) {
    state.slots.push(dealSlot(state, data, i));
  }

  // "Each player starts with one card from every type of experience."
  for (const player of state.players) {
    for (const deck of rules.startingHand) {
      // A card worth nothing is read out and thrown away when it is drawn.
      // Dealt into an opening hand instead, it never says its own words and
      // there is no way to be rid of it: one sat in a hand from round 3 to
      // round 37. Deal past them; they are out of the game like any other.
      for (let tries = 0; tries < 60; tries += 1) {
        const id = drawPlain(state, data, /** @type {DeckName} */ (deck));
        if (!id) break;
        const card = data.cardById[id];
        if (card.iq === 0 && card.eq === 0 && card.fq === 0) {
          state.decks[deck].discard.push(id);
          continue;
        }
        // A card that makes you discard another card is no use as one of the
        // three you start with: there is nothing in front of you to discard
        // yet, and the card sits there asking for something you cannot give.
        // Unlike a card worth nothing this one is perfectly good later, so it
        // goes back to the bottom of its own deck rather than to the pile.
        if (rules.openingHandAvoidsDiscardCards && card.effect?.kind === 'discardFromHand') {
          state.decks[deck].draw.push(id);
          continue;
        }
        player.hand.push(id);
        break;
      }
    }
  }

  return state;
}

/**
 * Work out the size setting as one multiplier per stat.
 *
 * A setting can say `scale: 0.6` to shrink everything, or give a `statScale`
 * with its own number for IQ, EQ and FQ. The second shape exists because the
 * rules doc asks whether EQ should simply be cheaper than the other two, and
 * the team can now answer that by playing it rather than by arguing about it.
 *
 * @param {Settings} rules
 * @returns {{iq: number, eq: number, fq: number}}
 */
function resolveScale(rules) {
  const size = rules.projectSizes[rules.defaultProjectSize];
  if (!size) return { iq: 1, eq: 1, fq: 1 };
  if (size.statScale) {
    return {
      iq: size.statScale.iq ?? 1,
      eq: size.statScale.eq ?? 1,
      fq: size.statScale.fq ?? 1,
    };
  }
  const flat = size.scale ?? 1;
  return { iq: flat, eq: flat, fq: flat };
}

/**
 * What a project asks for at the current size setting. Nothing ever drops
 * below one point in a stat, so a short game never hands out a free project.
 * @param {{iq: number, eq: number, fq: number}} base
 * @param {number|{iq: number, eq: number, fq: number}} scale
 * @param {number} floor
 */
export function scaleNeed(base, scale, floor = 1) {
  const per = typeof scale === 'number' ? { iq: scale, eq: scale, fq: scale } : scale;
  /** @type {any} */
  const out = {};
  for (const stat of STATS) out[stat] = Math.max(floor, Math.round(base[stat] * per[stat]));
  return /** @type {{iq: number, eq: number, fq: number}} */ (out);
}

/**
 * @param {GameState} state
 * @param {import('./data.js').GameData} data
 * @param {number} index
 * @returns {Slot}
 */
function dealSlot(state, data, index) {
  if (state.projectDraw.length === 0 && state.rules.reshuffleDiscards) {
    state.projectDraw = shuffle(state.rng, state.projectDiscard);
    state.projectDiscard = [];
  }
  const id = state.projectDraw.shift() ?? null;
  if (!id) return { index, projectId: null, need: null, have: { iq: 0, eq: 0, fq: 0 }, cards: [] };
  const project = data.projectById[id];
  return {
    index,
    projectId: id,
    need: scaleNeed(project, state.scale, state.rules.minimumPerStat),
    have: { iq: 0, eq: 0, fq: 0 },
    cards: [],
  };
}

/* ------------------------------------------------------------- seats, slots */

/** The two projects a seat can reach: the one on each side of them. */
export function slotsForSeat(seat, seatCount) {
  return [(seat - 1 + seatCount) % seatCount, seat % seatCount];
}

/** The two seats that share a project, and so both earn its star. */
export function seatsForSlot(slot, seatCount) {
  return [slot % seatCount, (slot + 1) % seatCount];
}

/** The seat across the table, used by Trade Day. */
export function seatAcross(seat, seatCount) {
  return (seat + Math.floor(seatCount / 2)) % seatCount;
}

/* ------------------------------------------------------------------- decks */

/**
 * Take the top card of a deck, reshuffling the discard pile back in first if
 * the setting allows it. Returns null when the deck is truly out of cards.
 * @param {GameState} state
 * @param {DeckName} deck
 * @returns {string|null}
 */
function drawRaw(state, deck) {
  const pile = state.decks[deck];
  if (pile.draw.length === 0) {
    if (!state.rules.reshuffleDiscards || pile.discard.length === 0) return null;
    pile.draw = shuffle(state.rng, pile.discard);
    pile.discard = [];
  }
  return pile.draw.shift() ?? null;
}

/**
 * Draw a card that is definitely an experience card. Used for setup and for
 * the Campus Festival draw, where stopping to resolve another Changing World
 * card in the middle would tangle the turn. Any Changing World card met this
 * way goes to the bottom of the deck and the draw is taken again.
 * @param {GameState} state
 * @param {import('./data.js').GameData} data
 * @param {DeckName} deck
 */
function drawPlain(state, data, deck) {
  // The Changing World cards found on the way are held here, not put back on
  // the pile. Pushing one onto the end of the draw pile meant the pile never
  // reached empty, and drawRaw only shuffles the discards back in when it is
  // empty, so a deck with a Changing World card in it and real cards in its
  // discard reported itself out of cards. With every Changing World card now
  // living in a fixed deck, that was no longer a corner.
  const held = [];
  let found = null;
  for (let tries = 0; tries < 200; tries += 1) {
    const id = drawRaw(state, deck);
    if (!id) break;
    if (!data.changingWorldById[id]) { found = id; break; }
    held.push(id);
  }
  // Back on top, in the order they were in, so the deck is as it was apart
  // from the one card taken out of it.
  if (held.length > 0) state.decks[deck].draw.unshift(...held);
  return found;
}

/* ----------------------------------------------------------------- actions */

/**
 * Play one action and get the next state.
 *
 * The state handed in is never changed. Anything illegal throws, which is how
 * the server rejects a client trying something it should not, rather than
 * quietly drifting out of step.
 *
 * @param {GameState} state
 * @param {Action} action
 * @param {import('./data.js').GameData} data
 * @returns {{state: GameState, events: GameEvent[]}}
 */
export function applyAction(state, action, data) {
  const s = clone(state);
  /** @type {GameEvent[]} */
  const events = [];
  const fail = (why) => {
    throw new Error(`${action.type} is not allowed right now: ${why}`);
  };

  if (s.over && action.type !== 'restart') fail('the game is over');

  switch (action.type) {
    case 'drawCard': {
      if (s.turn.phase !== 'draw') fail('it is not the draw step');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      if (!DECKS.includes(action.deck)) fail('no such deck');
      doDraw(s, data, action.deck, events);
      break;
    }
    case 'discardFromHand': {
      const pending = s.turn.pending;
      if (!pending || pending.kind !== 'discardFromHand') fail('nothing is waiting on a discard');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      discardCard(s, data, action.seat, action.cardId, pending.deck, events);
      s.turn.pending = null;
      s.turn.phase = 'work';
      break;
    }
    case 'commit': {
      if (s.turn.phase !== 'work') fail('it is not the work step');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      doCommit(s, data, action, events);
      break;
    }
    case 'placeOnStanding': {
      if (s.turn.phase !== 'work') fail('it is not the work step');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      doPlaceOnStanding(s, data, action, events);
      break;
    }
    case 'endTurn': {
      if (s.turn.phase !== 'work') fail('you still have to draw');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      endTurn(s, data, events);
      break;
    }
    case 'playWinningCard': {
      // Winner's Dilemma. Allowed before the draw as well as after it,
      // because somebody who has decided to end the game should not have to
      // take a turn first.
      if (s.turn.phase !== 'work' && s.turn.phase !== 'draw') fail('finish what is on the table first');
      if (action.seat !== s.turn.seat) fail('it is not your turn');
      doPlayWinningCard(s, data, action, events);
      break;
    }
    case 'worldChoice': {
      const pending = s.turn.pending;
      if (!pending || pending.kind === 'discardFromHand') fail('no Changing World card is open');
      resolveWorldChoice(s, data, action, events);
      break;
    }
    default:
      fail('unknown action');
  }

  return { state: s, events };
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {DeckName} deck
 * @param {GameEvent[]} events
 */
function doDraw(s, data, deck, events) {
  const seat = s.turn.seat;
  const player = s.players[seat];
  const id = drawRaw(s, deck);

  if (!id) {
    events.push({ type: 'deckEmpty', deck, seat });
    s.turn.phase = 'work';
    note(s, `${player.name} tried the ${deck} deck but it is empty.`);
    return;
  }

  const world = data.changingWorldById[id];
  if (world && world.effect?.kind === 'keepToWin') {
    // This one does not happen to anybody. It goes into the hand of whoever
    // drew it, quietly, and it is their draw for the turn. The table only
    // hears about it if they decide to play it, which they may never do.
    player.hand.push(id);
    events.push({ type: 'cardDrawn', seat, cardId: id, deck });
    note(s, `${player.name} drew ${world.title}.`, seat);
    s.turn.drawnCardId = id;
    s.turn.phase = 'work';
    return;
  }
  if (world) {
    events.push({ type: 'worldDrawn', seat, cardId: id });
    note(s, `${player.name} drew ${world.title}, which changes the world for everyone.`);
    openWorldCard(s, data, world, events);
    return;
  }

  const card = data.cardById[id];
  events.push({ type: 'cardDrawn', seat, cardId: id, deck });

  // A card worth nothing in all three stats is read out and thrown away, but
  // its words still happen: Writer's block really does skip your next turn.
  const blank = card.iq === 0 && card.eq === 0 && card.fq === 0;
  if (blank) {
    s.decks[deck].discard.push(id);
    events.push({ type: 'cardDiscarded', seat, cardId: id, reason: 'worthNothing' });
    note(s, `${player.name} drew ${card.title}, which is worth nothing and goes to the discard pile.`);
  } else {
    player.hand.push(id);
    // Only they may read this. A card that is announced to the table, like
    // one worth nothing or a Changing World card, is logged openly above.
    note(s, `${player.name} drew ${card.title}.`, seat);
  }

  s.turn.drawnCardId = id;
  applyCardEffect(s, data, card, seat, events);
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} card
 * @param {number} seat
 * @param {GameEvent[]} events
 */
function applyCardEffect(s, data, card, seat, events) {
  const player = s.players[seat];
  const effect = card.effect;
  if (!effect) {
    s.turn.phase = 'work';
    return;
  }

  if (effect.kind === 'skipNextTurn') {
    player.skipNextTurn = true;
    events.push({ type: 'skipQueued', seat });
    note(s, `${player.name} will sit out a turn.`);
    s.turn.phase = 'work';
    return;
  }

  if (effect.kind === 'discardFromHand') {
    const choices = player.hand.filter((id) => data.deckOf[id] === effect.deck);
    if (choices.length > 0) {
      s.turn.phase = 'choose';
      s.turn.pending = { kind: 'discardFromHand', deck: effect.deck, seat };
      events.push({ type: 'askDiscard', seat, deck: effect.deck, choices });
      return;
    }
    // Nothing to discard, so nothing happens. The card was written as "last
    // or next class card", and the team settled it this way: it bites the
    // hand you are holding or it does not bite at all.
    note(s, `${player.name} ${verb(player.name, 'have')} no ${effect.deck} card to discard.`);
  }

  s.turn.phase = 'work';
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {number} seat
 * @param {string} cardId
 * @param {DeckName} deck
 * @param {GameEvent[]} events
 */
function discardCard(s, data, seat, cardId, deck, events) {
  const player = s.players[seat];
  const at = player.hand.indexOf(cardId);
  if (at < 0) throw new Error('that card is not in your hand');
  if (data.deckOf[cardId] !== deck) throw new Error(`that is not a ${deck} card`);
  player.hand.splice(at, 1);
  s.decks[deck].discard.push(cardId);
  events.push({ type: 'cardDiscarded', seat, cardId, reason: 'cardText' });
  note(s, `${player.name} discarded ${data.cardById[cardId].title}.`);
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} action
 * @param {GameEvent[]} events
 */
function doCommit(s, data, action, events) {
  const seat = action.seat;
  const player = s.players[seat];
  const slot = s.slots[action.slot];
  if (!slot || !slot.projectId) throw new Error('there is no project in that place');
  if (!slotsForSeat(seat, s.players.length).includes(action.slot)) {
    throw new Error('you can only work on the two projects beside you');
  }
  // "Choose which project you want to contribute to." One project per turn, so
  // finishing one does not let you start pouring cards into its replacement.
  if (s.turn.committedSlot !== null && s.turn.committedSlot !== action.slot) {
    throw new Error('You put cards into the other project this turn. One project per turn.');
  }
  const cardIds = action.cardIds ?? [];
  if (cardIds.length === 0) throw new Error('pick at least one card');
  for (const id of cardIds) {
    if (!player.hand.includes(id)) throw new Error('that card is not in your hand');
    // A Changing World card you are holding is not worth any IQ, EQ or FQ
    // and does not belong to a project. It is played on its own or not at all.
    if (!data.cardById[id]) throw new Error('that card does not go into a project');
  }
  // "You must always have at least one card in your hand, unless you are
  // playing the card that wins the game." Emptying your hand leaves you with
  // nothing to answer a Changing World card with, and nothing to hold back.
  if (!commitAllowed(s, data, seat, slot, cardIds)) {
    throw new Error('Keep one card in hand. The only card you can play out of your last one is the card that wins the game.');
  }

  const added = { iq: 0, eq: 0, fq: 0 };
  for (const id of cardIds) {
    const at = player.hand.indexOf(id);
    if (at < 0) throw new Error('that card is not in your hand');
    player.hand.splice(at, 1);
    const card = data.cardById[id];
    for (const stat of STATS) added[stat] += card[stat];
    slot.cards.push({ cardId: id, seat, round: s.round });
  }
  for (const stat of STATS) slot.have[stat] += added[stat];

  s.turn.committedSlot = action.slot;
  // The project id travels with the event because the screen reads this
  // after the state has moved on, and a commit that finishes a project
  // leaves a different project in that slot by then.
  events.push({ type: 'committed', seat, slot: action.slot, cardIds, added, projectId: slot.projectId });
  note(s, `${player.name} put ${cardIds.length} card${cardIds.length === 1 ? '' : 's'} into ${data.projectById[slot.projectId].title}.`);

  if (isComplete(slot)) finishProject(s, data, slot, events);
}

/** @param {Slot} slot */
export function isComplete(slot) {
  if (!slot.need) return false;
  return STATS.every((stat) => slot.have[stat] >= slot.need[stat]);
}

/**
 * Points put in beyond what the project asked for. Kate called this out as a
 * real decision at the table, so the log keeps track of it.
 * @param {Slot} slot
 */
export function overshoot(slot) {
  if (!slot.need) return 0;
  return STATS.reduce((sum, stat) => sum + Math.max(0, slot.have[stat] - slot.need[stat]), 0);
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {Slot} slot
 * @param {GameEvent[]} events
 */
function finishProject(s, data, slot, events, takenBy) {
  const partners = seatsForSlot(slot.index, s.players.length);
  const project = data.projectById[slot.projectId];
  const waste = overshoot(slot);

  // Both neighbours built it. Who gets the credit is a rule, not a fact.
  // 'both' is the game the rules doc started from, where a star you take
  // gives your neighbour one too. 'finisher' is the one who put the last
  // card in, the one who turns it in, and only they take the star.
  // A Changing World card that says "take all the credit" names its player,
  // and that beats the credit rule: the point of the card is that one person
  // walks off with it.
  const takers = typeof takenBy === 'number' ? [takenBy] : creditedSeats(s, slot, partners);

  for (const seat of takers) s.players[seat].stars += 1;
  events.push({
    type: 'projectFinished',
    slot: slot.index,
    projectId: slot.projectId,
    partners,
    takers,
    overshoot: waste,
  });
  for (const seat of takers) events.push({ type: 'starAwarded', seat, stars: s.players[seat].stars });

  const names = takers.map((seat) => s.players[seat].name).join(' and ');
  note(s, takers.length !== 1
    ? `${project.title} is finished. ${names} each take a gold star.`
    : typeof takenBy === 'number'
      ? `${project.title} is finished outright. ${names} ${verb(names, 'take')} the gold star.`
      : `${project.title} is finished. ${names} turned it in and ${verb(names, 'take')} the gold star.`);

  s.finished.push({
    projectId: slot.projectId,
    partners,
    takers,
    round: s.round,
    cards: slot.cards.length,
    overshoot: waste,
    contributions: partners.map((seat) => ({
      seat,
      cards: slot.cards.filter((c) => c.seat === seat).length,
    })),
  });

  for (const entry of slot.cards) s.decks[data.deckOf[entry.cardId]].discard.push(entry.cardId);
  s.projectDiscard.push(slot.projectId);

  // The turn's one project is finished, so no more cards go anywhere this
  // turn, not even into the card that replaces it.
  s.turn.committedSlot = -1;

  const fresh = dealSlot(s, data, slot.index);
  s.slots[slot.index] = fresh;
  if (fresh.projectId) {
    events.push({ type: 'projectDealt', slot: slot.index, projectId: fresh.projectId });
  }

  checkWinner(s, events);
}

/**
 * May this seat put exactly these cards into this project? Only the hand size
 * rule is checked here; reach and one project per turn are checked where the
 * move is applied. Exported so the legal move list and the bot ask the same
 * question the rule asks, instead of each keeping their own copy of it.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {number} seat
 * @param {Slot} slot
 * @param {string[]} cardIds
 */
export function commitAllowed(s, data, seat, slot, cardIds) {
  if (cardIds.length === 0) return false;
  if (!s.rules.keepOneCard) return true;
  if (s.players[seat].hand.length > cardIds.length) return true;
  return winsTheGame(s, data, seat, slot, cardIds);
}

/**
 * Would playing exactly these cards into this project win the game outright?
 * That is the one time a player is allowed to empty their hand.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {number} seat
 * @param {Slot} slot
 * @param {string[]} cardIds
 */
function winsTheGame(s, data, seat, slot, cardIds) {
  const have = { ...slot.have };
  for (const id of cardIds) {
    const card = data.cardById[id];
    if (!card) return false;
    for (const stat of STATS) have[stat] += card[stat];
  }
  if (!isComplete({ ...slot, have })) return false;
  const partners = seatsForSlot(slot.index, s.players.length);
  if (!creditedSeats(s, slot, partners).includes(seat)) return false;
  return s.players[seat].stars + 1 >= s.rules.starsToWin;
}

/**
 * The seats that take a star for a finished project.
 * @param {GameState} s
 * @param {Slot} slot
 * @param {number[]} partners the two neighbours who share the project
 * @returns {number[]}
 */
function creditedSeats(s, slot, partners) {
  if (s.rules.creditForProject !== 'finisher') return partners;
  // The finisher is whoever is taking the turn: a project is only ever
  // completed by a commit, and a commit is only legal on your own turn.
  const seat = s.turn.seat;
  return partners.includes(seat) ? [seat] : partners;
}

/**
 * Winner's Dilemma. The card is in a hand rather than on the table, nobody
 * else knows it is there, and playing it ends the game on the spot. There is
 * nothing to weigh up in the rules: the weighing up is the card.
 *
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} action
 * @param {GameEvent[]} events
 */
function doPlayWinningCard(s, data, action, events) {
  const seat = action.seat;
  const player = s.players[seat];
  const card = data.changingWorldById[action.cardId];
  if (!card || card.effect?.kind !== 'keepToWin') throw new Error('that is not a card you can play to win');
  const at = player.hand.indexOf(action.cardId);
  if (at < 0) throw new Error('that card is not in your hand');

  player.hand.splice(at, 1);
  s.worldPlayed = (s.worldPlayed ?? []).concat(card.id);
  s.over = true;
  s.winner = seat;
  s.wonWith = card.id;
  s.turn.phase = 'over';
  events.push({ type: 'gameOver', winner: seat, stars: s.players.map((p) => p.stars), wonWith: card.id });
  note(s, `${player.name} played ${card.title}. The game ends here, and ${verb(player.name, 'win')} by using AI rather than by skill or strategy.`);
}

/**
 * @param {GameState} s
 * @param {GameEvent[]} events
 */
function checkWinner(s, events) {
  const target = s.rules.starsToWin;
  const reached = s.players.filter((p) => p.stars >= target);
  if (reached.length === 0) return;
  // Both partners can cross the line on the same project. The one with more
  // stars wins; a true tie is recorded as a tie rather than broken at random.
  const best = Math.max(...reached.map((p) => p.stars));
  const top = reached.filter((p) => p.stars === best);
  s.over = true;
  if (top.length === 1) {
    s.winner = top[0].seat;
  } else if (s.rules.tieBreak === 'finisher' && top.some((p) => p.seat === s.turn.seat)) {
    // Two partners can cross the line on the same project. Under this setting
    // the one who placed the last card takes it.
    s.winner = s.turn.seat;
  } else {
    s.winner = top.map((p) => p.seat);
  }
  s.turn.phase = 'over';
  events.push({ type: 'gameOver', winner: s.winner, stars: s.players.map((p) => p.stars) });
  const champions = Array.isArray(s.winner) ? s.winner : [s.winner];
  note(s, champions.length === 1
    ? `${s.players[champions[0]].name} reaches ${best} stars and wins.`
    : `${champions.map((seat) => s.players[seat].name).join(' and ')} finish together on ${best} stars and share the win.`);
}

/* --------------------------------------------------------- changing world */

/**
 * Whether a standing card has its set. For a matching card that is two or
 * more of one subject, and a class card's subject is its title; otherwise it
 * is simply enough cards of the right deck.
 * @param {any} standing
 * @param {import('./data.js').GameData} data
 */
export function standingIsMet(standing, data) {
  const ids = standing.cards.map((entry) => entry.cardId);
  if (!standing.matching) return ids.length >= standing.count;
  const bySubject = {};
  for (const id of ids) {
    const subject = data.cardById[id]?.title ?? id;
    bySubject[subject] = (bySubject[subject] ?? 0) + 1;
    if (bySubject[subject] >= standing.count) return true;
  }
  return false;
}

/**
 * Put cards on a Changing World card that is sitting on the table.
 *
 * This is its own thing, not a move on a project: the one project per turn
 * promise is about projects, and a card put here is not going into one. The
 * player who puts the card on it that completes the set finishes a project
 * at once, which is the next question the game asks them.
 *
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} action
 * @param {GameEvent[]} events
 */
function doPlaceOnStanding(s, data, action, events) {
  const seat = action.seat;
  const player = s.players[seat];
  const standing = s.standing[action.standing];
  if (!standing) throw new Error('there is no card there to put anything on');
  // Finishing a project closes the turn for building, and completing one of
  // these finishes a project, so two of them in a turn would be two stars
  // out of one turn.
  if (s.turn.committedSlot === -1) {
    throw new Error('That project is finished. Nothing more goes down this turn.');
  }

  const cardIds = action.cardIds ?? [];
  if (cardIds.length === 0) throw new Error('pick at least one card');
  for (const id of cardIds) {
    if (!player.hand.includes(id)) throw new Error('that card is not in your hand');
    if (data.deckOf[id] !== standing.deck) {
      throw new Error(`only ${standing.deck} cards go on that one`);
    }
  }
  // The hand rule holds here too: emptying your hand onto a Changing World
  // card is still emptying your hand, and this does not win the game by
  // itself, so it is never the card that wins.
  if (s.rules.keepOneCard && player.hand.length === cardIds.length) {
    throw new Error('Keep one card in hand. The only card you can play out of your last one is the card that wins the game.');
  }

  for (const id of cardIds) {
    player.hand.splice(player.hand.indexOf(id), 1);
    standing.cards.push({ cardId: id, seat, round: s.round });
  }
  events.push({ type: 'placedOnStanding', seat, standing: action.standing, cardIds });
  const title = data.changingWorldById[standing.cardId].title;
  note(s, `${player.name} put ${cardIds.length} card${cardIds.length === 1 ? '' : 's'} on ${title}.`);

  if (!standingIsMet(standing, data)) return;

  const options = slotsForSeat(seat, s.players.length)
    .filter((index) => s.slots[index]?.projectId);
  if (options.length === 0) {
    // Nothing of theirs to finish. The card is spent rather than held open
    // for a board that may never come back.
    note(s, `${title} is complete, but ${player.name} has no project to finish with it.`);
    spendStanding(s, data, action.standing, events);
    return;
  }
  s.turn.phase = 'world';
  s.turn.pending = { kind: 'standingFinish', waiting: [seat], standing: action.standing, options };
  events.push({ type: 'askStandingFinish', seat, options });
}

/** Take a standing card off the table, its cards going to their piles. */
function spendStanding(s, data, index, events) {
  const standing = s.standing[index];
  if (!standing) return;
  for (const entry of standing.cards) s.decks[data.deckOf[entry.cardId]].discard.push(entry.cardId);
  s.worldPlayed = (s.worldPlayed ?? []).concat(standing.cardId);
  events.push({ type: 'standingSpent', cardId: standing.cardId });
  s.standing.splice(index, 1);
}

/**
 * Sweep an unfinished project off the board and deal a new one in its place.
 * Everything already put into it goes to the discard piles it came from, so
 * the count of cards in the game is unchanged, and the project card itself
 * goes to the project discard the way a finished one does.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {number} index
 * @param {GameEvent[]} events
 */
function resetSlot(s, data, index, events) {
  const slot = s.slots[index];
  if (!slot?.projectId) return;
  for (const entry of slot.cards) s.decks[data.deckOf[entry.cardId]].discard.push(entry.cardId);
  s.projectDiscard.push(slot.projectId);
  events.push({ type: 'projectReset', slot: index, projectId: slot.projectId, cards: slot.cards.length });
  const fresh = dealSlot(s, data, index);
  s.slots[index] = fresh;
  if (fresh.projectId) events.push({ type: 'projectDealt', slot: index, projectId: fresh.projectId });
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} world
 * @param {GameEvent[]} events
 */
function openWorldCard(s, data, world, events) {
  s.turn.worldCardId = world.id;
  const effect = world.effect;
  const seatCount = s.players.length;

  if (effect.kind === 'everyoneDraws') {
    const howMany = Math.max(1, effect.count ?? 1);
    for (let seat = 0; seat < seatCount; seat += 1) {
      for (let n = 0; n < howMany; n += 1) {
        const id = drawPlain(s, data, effect.deck);
        if (!id) break;
        s.players[seat].hand.push(id);
        events.push({ type: 'cardDrawn', seat, cardId: id, deck: effect.deck, fromWorld: true });
      }
    }
    note(s, howMany === 1
      ? `Everyone drew a ${effect.deck} card.`
      : `Everyone drew ${howMany} ${effect.deck} cards.`);
    closeWorldCard(s, data, events);
    return;
  }

  // "Anyone with a social card currently in your hand, skip your next turn."
  // Nobody chooses anything, so it settles itself and the turn carries on.
  if (effect.kind === 'skipIfHolding') {
    const caught = [];
    for (let seat = 0; seat < seatCount; seat += 1) {
      if (!s.players[seat].hand.some((id) => data.deckOf[id] === effect.deck)) continue;
      s.players[seat].skipNextTurn = true;
      caught.push(seat);
      events.push({ type: 'skipQueued', seat });
    }
    note(s, caught.length === 0
      ? `Nobody is holding a ${effect.deck} card, so nothing changes.`
      : `${caught.map((seat) => s.players[seat].name).join(', ')} held a ${effect.deck} card and will sit out a turn.`);
    closeWorldCard(s, data, events);
    return;
  }

  // "All uncompleted projects on the board are replaced and start new."
  // The cards already put in go to their discard piles, the same as they do
  // when a project is finished, so nothing vanishes from the game.
  if (effect.kind === 'resetAllProjects') {
    let wiped = 0;
    for (let index = 0; index < s.slots.length; index += 1) {
      if (!s.slots[index]?.projectId) continue;
      wiped += 1;
      resetSlot(s, data, index, events);
    }
    // The project this turn was about may not be there any more, so the one
    // project per turn promise has nothing left to hold the player to.
    s.turn.committedSlot = null;
    note(s, wiped === 0
      ? 'There was nothing on the board to replace.'
      : `${wiped} unfinished project${wiped === 1 ? '' : 's'} swept off the board and replaced.`);
    closeWorldCard(s, data, events);
    return;
  }

  if (effect.kind === 'everyoneDiscards') {
    const waiting = [];
    for (let seat = 0; seat < seatCount; seat += 1) {
      const has = s.players[seat].hand.some((id) => data.deckOf[id] === effect.deck);
      if (has) waiting.push(seat);
    }
    if (waiting.length === 0) {
      note(s, `Nobody is holding a ${effect.deck} card, so nothing changes.`);
      closeWorldCard(s, data, events);
      return;
    }
    s.turn.phase = 'world';
    s.turn.pending = { kind: 'everyoneDiscards', deck: effect.deck, waiting, chosen: {} };
    events.push({ type: 'askWorldDiscard', deck: effect.deck, waiting });
    return;
  }

  // "Everyone draw a social card, read it, and then give it to a player of
  // your choice." The card is never really yours: it waits here until you say
  // where it goes, so it cannot be played or counted in the meantime.
  if (effect.kind === 'drawAndGive') {
    /** @type {Record<number, string>} */
    const drawn = {};
    const waiting = [];
    for (let seat = 0; seat < seatCount; seat += 1) {
      const id = drawPlain(s, data, effect.deck);
      if (!id) continue;
      drawn[seat] = id;
      waiting.push(seat);
    }
    if (waiting.length === 0) {
      note(s, `The ${effect.deck} deck had nothing left, so nothing changes.`);
      closeWorldCard(s, data, events);
      return;
    }
    s.turn.phase = 'world';
    s.turn.pending = { kind: 'drawAndGive', deck: effect.deck, waiting, drawn, given: {} };
    events.push({ type: 'askGive', deck: effect.deck, waiting });
    return;
  }

  // "Choose one uncompleted project to force them to start from scratch. The
  // project at the diagonal receives the same treatment." Only the player who
  // drew the card chooses.
  if (effect.kind === 'resetChosenProject') {
    const options = s.slots.filter((slot) => slot?.projectId).map((slot) => slot.index);
    if (options.length === 0) {
      note(s, 'There was no project on the board to send back to the start.');
      closeWorldCard(s, data, events);
      return;
    }
    s.turn.phase = 'world';
    s.turn.pending = {
      kind: 'resetChosenProject',
      waiting: [s.turn.seat],
      options,
      alsoDiagonal: effect.alsoDiagonal !== false,
    };
    events.push({ type: 'askProjectReset', seat: s.turn.seat, options });
    return;
  }

  // "This card stays on the table." It settles nothing now: it goes down and
  // waits for people to put cards on it, and the turn carries on.
  if (effect.kind === 'standing') {
    s.standing.push({
      cardId: world.id,
      deck: effect.deck,
      count: effect.count,
      matching: effect.matching === true,
      cards: [],
    });
    events.push({ type: 'standingOpened', cardId: world.id, deck: effect.deck, count: effect.count });
    note(s, `${data.changingWorldById[world.id].title} is on the table now.`);
    closeWorldCard(s, data, events);
    return;
  }

  if (effect.kind === 'tradeAcross') {
    s.turn.phase = 'world';
    s.turn.pending = {
      kind: 'tradeAcross',
      waiting: s.players.map((p) => p.seat),
      offers: {},
    };
    events.push({ type: 'askTrade', waiting: s.players.map((p) => p.seat) });
    return;
  }

  closeWorldCard(s, data, events);
}

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} action
 * @param {GameEvent[]} events
 */
function resolveWorldChoice(s, data, action, events) {
  const pending = /** @type {any} */ (s.turn.pending);
  const seat = action.seat;
  if (!pending.waiting.includes(seat)) throw new Error('you have already answered');

  if (pending.kind === 'everyoneDiscards') {
    discardCard(s, data, seat, action.cardId, pending.deck, events);
    pending.chosen[seat] = action.cardId;
  } else if (pending.kind === 'tradeAcross') {
    // Career Fair is a trade, not an offer: everybody who has a card to give
    // gives one. Only an empty hand, which the keep one card rule normally
    // rules out anyway, can answer with nothing.
    const canGo = tradeableHand(s, data, seat);
    if (action.cardId === null || action.cardId === undefined) {
      if (canGo.length > 0) throw new Error('Career Fair is a trade. Pick a card to hand over.');
      pending.offers[seat] = null;
    } else {
      if (!canGo.includes(action.cardId)) throw new Error('that is not a card you can hand over');
      pending.offers[seat] = action.cardId;
    }
  } else if (pending.kind === 'drawAndGive') {
    const to = action.toSeat;
    if (typeof to !== 'number' || !s.players[to]) throw new Error('pick somebody to give it to');
    if (to === seat) throw new Error('the card has to go to somebody else');
    pending.given[seat] = to;
  } else if (pending.kind === 'resetChosenProject') {
    const slot = action.slot;
    if (!pending.options.includes(slot)) throw new Error('pick one of the projects on the table');
    pending.slot = slot;
  } else if (pending.kind === 'standingFinish') {
    const slot = action.slot;
    if (!pending.options.includes(slot)) throw new Error('pick one of the projects beside you');
    pending.slot = slot;
  }

  pending.waiting = pending.waiting.filter((x) => x !== seat);
  if (pending.waiting.length > 0) return;

  if (pending.kind === 'tradeAcross') doTrade(s, data, pending, events);
  if (pending.kind === 'drawAndGive') doGive(s, data, pending, events);
  if (pending.kind === 'resetChosenProject') doProjectReset(s, data, pending, events);
  if (pending.kind === 'standingFinish') {
    // The card is spent first, so its cards are in their piles before the
    // project is torn down and the board is dealt again.
    const taker = seat;
    const slot = s.slots[pending.slot];
    spendStanding(s, data, pending.standing, events);
    s.turn.pending = null;
    s.turn.phase = 'work';
    if (slot?.projectId) finishProject(s, data, slot, events, taker);
    if (s.over) return;
    // Finishing a project closes the turn for building, the same as any
    // other finish, and this one did not come out of the turn's project.
    s.turn.committedSlot = -1;
    return;
  }
  closeWorldCard(s, data, events);
}

/**
 * Hand each drawn card to the player it was promised to. Nobody holds their
 * own: the card goes straight from the deck to somebody else's hand.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} pending
 * @param {GameEvent[]} events
 */
function doGive(s, data, pending, events) {
  for (const key of Object.keys(pending.drawn)) {
    const from = Number(key);
    const cardId = pending.drawn[from];
    const to = pending.given[from];
    if (to === undefined) {
      // Nobody said where it goes, which can only happen if the answer never
      // came. The card goes back rather than out of the game.
      s.decks[data.deckOf[cardId]].discard.push(cardId);
      continue;
    }
    s.players[to].hand.push(cardId);
    events.push({ type: 'cardGiven', from, to });
    note(s, `${s.players[from].name} gave a ${pending.deck} card to ${s.players[to].name}.`,
      /* only the two of them can read which card it was */ undefined);
  }
}

/**
 * Send the chosen project, and the one across the table from it, back to the
 * start. Everything in them goes to the discard piles it came from.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} pending
 * @param {GameEvent[]} events
 */
function doProjectReset(s, data, pending, events) {
  const targets = [pending.slot];
  if (pending.alsoDiagonal) {
    const diagonal = (pending.slot + Math.floor(s.slots.length / 2)) % s.slots.length;
    if (diagonal !== pending.slot && s.slots[diagonal]?.projectId) targets.push(diagonal);
  }
  const names = targets.map((index) => data.projectById[s.slots[index].projectId].title);
  for (const index of targets) resetSlot(s, data, index, events);
  if (s.turn.committedSlot !== null && targets.includes(s.turn.committedSlot)) s.turn.committedSlot = null;
  note(s, `${names.join(' and ')} went back to the start.`);
}

/**
 * Swap the offered cards across the table. If either side kept their cards to
 * themselves, that pair simply does not trade.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {any} pending
 * @param {GameEvent[]} events
 */
function doTrade(s, data, pending, events) {
  const seatCount = s.players.length;
  const done = new Set();
  for (let seat = 0; seat < seatCount; seat += 1) {
    const other = seatAcross(seat, seatCount);
    const key = [seat, other].sort().join('-');
    if (done.has(key) || other === seat) continue;
    done.add(key);
    const mine = pending.offers[seat];
    const theirs = pending.offers[other];
    if (!mine || !theirs) {
      note(s, `${s.players[seat].name} and ${s.players[other].name} did not trade.`);
      continue;
    }
    swapCard(s, seat, other, mine, theirs);
    events.push({ type: 'traded', seats: [seat, other], cardIds: [mine, theirs] });
    note(s, `${s.players[seat].name} traded ${data.cardById[mine].title} for ${data.cardById[theirs].title}.`);
  }
}

/**
 * The cards in a hand that can leave it. A Changing World card somebody is
 * holding is theirs to play or to sit on, and "hold onto it for the rest of
 * the game" means nobody can trade it away from them either.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {number} seat
 */
function tradeableHand(s, data, seat) {
  return s.players[seat].hand.filter((id) => !data.changingWorldById[id]);
}

function swapCard(s, a, b, cardA, cardB) {
  const handA = s.players[a].hand;
  const handB = s.players[b].hand;
  handA.splice(handA.indexOf(cardA), 1);
  handB.splice(handB.indexOf(cardB), 1);
  handA.push(cardB);
  handB.push(cardA);
}

/**
 * The world has finished changing. The rules say the person who drew the card
 * then draws again for their own turn, so the turn goes back to the draw step.
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {GameEvent[]} events
 */
function closeWorldCard(s, data, events) {
  const id = s.turn.worldCardId;
  if (id) {
    s.worldPlayed = (s.worldPlayed ?? []).concat(id);
    events.push({ type: 'worldResolved', cardId: id });
  }
  s.turn.worldCardId = null;
  s.turn.pending = null;
  s.turn.phase = 'draw';
  const again = s.players[s.turn.seat].name;
  note(s, `${again} ${verb(again, 'draw')} again.`);
}

/* -------------------------------------------------------------- turn order */

/**
 * @param {GameState} s
 * @param {import('./data.js').GameData} data
 * @param {GameEvent[]} events
 */
function endTurn(s, data, events) {
  if (s.over) return;
  const seatCount = s.players.length;
  events.push({ type: 'turnEnded', seat: s.turn.seat });

  let seat = s.turn.seat;
  for (let step = 0; step < seatCount * 2 + 1; step += 1) {
    seat = (seat + 1) % seatCount;
    if (seat === s.startingSeat) s.round += 1;
    if (s.players[seat].skipNextTurn) {
      s.players[seat].skipNextTurn = false;
      events.push({ type: 'turnSkipped', seat });
      note(s, `${s.players[seat].name} ${verb(s.players[seat].name, 'sit')} this one out.`);
      continue;
    }
    break;
  }

  if (s.round > s.rules.maxRounds) {
    // Nobody won. Somebody may be ahead, which is worth recording, but being
    // ahead when the clock stops is not the same thing as reaching three
    // stars and the screen should not pretend otherwise.
    s.over = true;
    s.ranOut = true;
    s.round = s.rules.maxRounds;
    s.turn.phase = 'over';
    const best = Math.max(...s.players.map((p) => p.stars));
    const top = s.players.filter((p) => p.stars === best);
    s.leaders = best === 0 ? [] : top.map((p) => p.seat);
    s.winner = null;
    events.push({ type: 'gameOver', winner: null, leaders: s.leaders, stars: s.players.map((p) => p.stars), ranOut: true });
    note(s, `The game ran out of rounds after ${s.rules.maxRounds} and nobody reached ${s.rules.starsToWin} stars.`);
    return;
  }

  s.turn.seat = seat;
  s.turn.phase = 'draw';
  s.turn.drawnCardId = null;
  s.turn.pending = null;
  s.turn.committedSlot = null;
  events.push({ type: 'turnStarted', seat, round: s.round });
}

/* ------------------------------------------------------------------ views */

/**
 * What one seat is allowed to see. Other people's hands come back as a count,
 * so an online player cannot read them out of the network traffic.
 * @param {GameState} state
 * @param {number|null} seat null for a spectator
 * @returns {GameState}
 */
export function viewFor(state, seat) {
  const view = clone(state);
  view.log = view.log.filter((line) => line.only === undefined || line.only === seat);
  view.players = view.players.map((p) => (p.seat === seat
    ? p
    : { ...p, hand: [], handCount: p.hand.length }));
  for (const deck of DECKS) {
    view.decks[deck] = {
      draw: [],
      drawCount: state.decks[deck].draw.length,
      discard: state.decks[deck].discard.slice(-1),
      discardCount: state.decks[deck].discard.length,
    };
  }
  // A pending question carries everybody's answers so the engine can settle
  // it. The screen only ever needs this seat's own, and in a pass and play
  // game the screen is in front of whoever is holding the device, so the
  // rest is cut out here rather than trusted not to be looked at.
  const pending = view.turn?.pending;
  if (pending) {
    const mineOnly = (map) => (map && map[seat] !== undefined ? { [seat]: map[seat] } : {});
    if (pending.drawn) pending.drawn = mineOnly(pending.drawn);
    if (pending.offers) pending.offers = mineOnly(pending.offers);
    if (pending.chosen) pending.chosen = mineOnly(pending.chosen);
  }

  view.projectDraw = [];
  view.projectDrawCount = state.projectDraw.length;
  view.rng = { s: 0 };
  view.youAre = seat;
  return view;
}

/**
 * Every action a seat could legally take right now. The screen uses this to
 * decide what to light up, and the bot uses it to decide what to do.
 * @param {GameState} s
 * @param {number} seat
 * @param {import('./data.js').GameData} data
 * @returns {Action[]}
 */
export function legalActions(s, seat, data) {
  if (s.over) return [];
  const out = [];
  const pending = s.turn.pending;

  if (pending && pending.kind !== 'discardFromHand') {
    if (pending.waiting.includes(seat)) {
      if (pending.kind === 'everyoneDiscards') {
        for (const id of s.players[seat].hand) {
          if (data.deckOf[id] === pending.deck) out.push({ type: 'worldChoice', seat, cardId: id });
        }
      } else if (pending.kind === 'drawAndGive') {
        for (const other of s.players) {
          if (other.seat !== seat) out.push({ type: 'worldChoice', seat, toSeat: other.seat });
        }
      } else if (pending.kind === 'resetChosenProject' || pending.kind === 'standingFinish') {
        for (const slot of pending.options) out.push({ type: 'worldChoice', seat, slot });
      } else {
        // Career Fair. Nobody may sit it out, so "no card" is only on offer
        // to a player with nothing they can hand over.
        const canGo = tradeableHand(s, data, seat);
        if (canGo.length === 0) out.push({ type: 'worldChoice', seat, cardId: null });
        for (const id of canGo) out.push({ type: 'worldChoice', seat, cardId: id });
      }
    }
    return out;
  }

  if (seat !== s.turn.seat) return out;

  if (pending && pending.kind === 'discardFromHand') {
    for (const id of s.players[seat].hand) {
      if (data.deckOf[id] === pending.deck) out.push({ type: 'discardFromHand', seat, cardId: id });
    }
    return out;
  }

  if (s.turn.phase === 'draw') {
    for (const deck of DECKS) out.push({ type: 'drawCard', seat, deck });
    return out;
  }

  if (s.turn.phase === 'work') {
    out.push({ type: 'endTurn', seat });
    for (const id of s.players[seat].hand) {
      if (data.changingWorldById[id]?.effect?.kind === 'keepToWin') {
        out.push({ type: 'playWinningCard', seat, cardId: id });
      }
    }
    // Cards onto a Changing World card sitting on the table. One at a time
    // here, the same way the list offers one card at a time into a project.
    for (let index = 0; index < (s.turn.committedSlot === -1 ? 0 : s.standing.length); index += 1) {
      const standing = s.standing[index];
      for (const id of s.players[seat].hand) {
        if (data.deckOf[id] !== standing.deck) continue;
        if (s.rules.keepOneCard && s.players[seat].hand.length === 1) continue;
        out.push({ type: 'placeOnStanding', seat, standing: index, cardIds: [id] });
      }
    }
    for (const slot of slotsForSeat(seat, s.players.length)) {
      if (!s.slots[slot].projectId) continue;
      if (s.turn.committedSlot !== null && s.turn.committedSlot !== slot) continue;
      for (const id of s.players[seat].hand) {
        if (!data.cardById[id]) continue;             // a held Changing World card
        if (!commitAllowed(s, data, seat, s.slots[slot], [id])) continue;
        out.push({ type: 'commit', seat, slot, cardIds: [id] });
      }
    }
  }
  return out;
}

/* ----------------------------------------------------------------- helpers */

/**
 * @param {GameState} s
 * @param {string} text
 * @param {number} [only] the one seat allowed to read this line. The log is
 *   shown in the menu, and in a pass and play game the menu is open to
 *   whoever is holding the device, so a line naming a card somebody drew
 *   hands them the very thing the curtain is there to hide.
 */
/**
 * The present tense verb that belongs with a player's name. A seat can be
 * called You, which is the default for the player in a game against bots,
 * and "You draws again" is not English. Pass the plain form.
 * @param {string} name
 * @param {string} base
 */
function verb(name, base) {
  const irregular = { have: 'has', do: 'does', be: 'is' };
  if (String(name).trim().toLowerCase() === 'you') return base;
  return irregular[base] ?? `${base}s`;
}

function note(s, text, only) {
  const line = { round: s.round, seat: s.turn.seat, text };
  if (only !== undefined) line.only = only;
  s.log.push(line);
  if (s.log.length > 400) s.log.shift();
}

/** A deep copy, so a state handed to `applyAction` is never changed underneath. */
function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

/**
 * @typedef {'class'|'research'|'social'} DeckName
 * @typedef {{iq: number, eq: number, fq: number}} Stats
 * @typedef {{index: number, projectId: string|null, need: Stats|null, have: Stats,
 *            cards: {cardId: string, seat: number, round: number}[]}} Slot
 * @typedef {object} Settings
 * @typedef {object} GameState
 * @typedef {object} Action
 * @typedef {object} GameEvent
 */
