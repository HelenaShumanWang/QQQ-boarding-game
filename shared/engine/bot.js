/**
 * A plain, sensible player.
 *
 * It fills an empty seat online and it is the player the simulator uses, so the
 * balance numbers come from the shipped rules rather than from a sketch of
 * them. It plays the way a thoughtful person does on a first evening: work out
 * which deck feeds the thing the nearby projects are short of, and put cards in
 * when they are worth more to the project than they cost in waste. It does not
 * bluff, hoard, or read the table.
 */

import { DECKS, STATS, commitAllowed, isComplete, legalActions, slotsForSeat, standingIsMet } from './game.js';

/** What one draw from each deck is worth on average, measured from the data. */
export function deckAverages(data) {
  /** @type {Record<string, {iq: number, eq: number, fq: number}>} */
  const out = {};
  for (const deck of DECKS) {
    const cards = data.decks[deck].cards;
    const total = { iq: 0, eq: 0, fq: 0 };
    for (const card of cards) for (const stat of STATS) total[stat] += card[stat];
    out[deck] = {
      iq: total.iq / cards.length,
      eq: total.eq / cards.length,
      fq: total.fq / cards.length,
    };
  }
  return out;
}

/**
 * Decide what to do next.
 * @param {any} state
 * @param {number} seat
 * @param {any} data
 * @param {{averages?: any, patience?: number}} [options]
 * @returns {any|null} an action, or null if there is nothing to do
 */
export function botAction(state, seat, data, options = {}) {
  const legal = legalActions(state, seat, data);
  if (legal.length === 0) return null;
  const averages = options.averages ?? deckAverages(data);

  const pending = state.turn.pending;
  if (pending) return botChoice(state, seat, data, pending, legal);
  if (state.turn.phase === 'draw') return { type: 'drawCard', seat, deck: pickDeck(state, seat, data, averages) };
  if (state.turn.phase === 'work') return pickWork(state, seat, data, options.patience ?? 0);
  return null;
}

/**
 * The project this seat is working on.
 *
 * Spreading cards over both neighbouring projects is the losing move, because
 * a card put into a project is stuck there until that project is done. So the
 * bot picks the one that is furthest along and keeps feeding it, which is also
 * how it ends up pulling in the same direction as the partner who shares it.
 */
function homeSlot(state, seat) {
  const chosen = state.turn.committedSlot;
  const reachable = slotsForSeat(seat, state.players.length)
    .map((index) => state.slots[index])
    .filter((slot) => slot && slot.projectId);
  if (chosen !== null && chosen !== undefined) {
    return reachable.find((slot) => slot.index === chosen) ?? null;
  }
  let best = null;
  for (const slot of reachable) {
    if (!best || progress(slot) > progress(best)) best = slot;
  }
  return best;
}

/* ------------------------------------------------------------------- draw */

/**
 * Pick the deck whose average card best feeds what the two nearby projects
 * still need. EQ is scarce in this game, so when a project is short of EQ this
 * lands on the social deck, which is where nearly all of it lives.
 */
function pickDeck(state, seat, data, averages) {
  const need = shortfall(state, seat);
  const hand = handTotal(state, seat, data);
  /** @type {import('./game.js').DeckName} */
  let best = DECKS.find((deck) => state.decks[deck].draw.length > 0
    || (state.rules.reshuffleDiscards && state.decks[deck].discard.length > 0)) ?? DECKS[0];
  let bestScore = -Infinity;
  for (const deck of DECKS) {
    // A pile that cannot produce a card is not a choice. Reaching for one no
    // longer costs the turn's draw, so a bot that kept picking it would
    // never get past its own draw step.
    const pile = state.decks[deck];
    if (pile.draw.length === 0 && !(state.rules.reshuffleDiscards && pile.discard.length > 0)) continue;
    const avg = averages[deck];
    let score = 0;
    for (const stat of STATS) {
      // Only count what the project can still use, and only after the cards
      // already in hand have been spent on it. Without that cap the social
      // deck wins every single draw, because it is the richest deck overall,
      // and the player never goes and gets the IQ the project is waiting for.
      const room = Math.max(0, need[stat] - hand[stat]);
      score += Math.min(avg[stat], room);
    }
    if (score > bestScore) {
      bestScore = score;
      best = deck;
    }
  }
  return best;
}

/** What the project this seat is working on is still short of. */
function shortfall(state, seat) {
  const need = { iq: 0, eq: 0, fq: 0 };
  const slot = homeSlot(state, seat);
  if (!slot?.need) return need;
  for (const stat of STATS) need[stat] = Math.max(0, slot.need[stat] - slot.have[stat]);
  return need;
}

/** Everything the two reachable projects are still short of, added up. */
function nearbyNeed(state, seat) {
  const need = { iq: 0, eq: 0, fq: 0 };
  for (const index of slotsForSeat(seat, state.players.length)) {
    const slot = state.slots[index];
    if (!slot?.need) continue;
    for (const stat of STATS) need[stat] += Math.max(0, slot.need[stat] - slot.have[stat]);
  }
  return need;
}

/**
 * The cards in hand that can be played into a project. A Changing World card
 * somebody is holding, which today means Winner's Dilemma, is not one of
 * them: it is worth nothing, it cannot be traded and the bot never plays it.
 * Leaving it in would feed NaN into every sum below.
 */
function playableHand(state, seat, data) {
  return state.players[seat].hand.filter((id) => data.cardById[id]);
}

function handTotal(state, seat, data) {
  const total = { iq: 0, eq: 0, fq: 0 };
  for (const id of playableHand(state, seat, data)) {
    const card = data.cardById[id];
    for (const stat of STATS) total[stat] += card[stat];
  }
  return total;
}

/* ------------------------------------------------------------------- work */

/**
 * Work out the best thing to do with the hand. In order of preference:
 * finish a project, make clear progress on one, or hold the cards for later.
 * @param {number} patience how many wasted points the bot will swallow to make
 *   progress on a project it cannot finish yet. 0 means it only plays cards
 *   that are worth at least as much as they waste.
 */
/**
 * The cards in hand that would complete a Changing World card sitting on the
 * table, if any. Completing one finishes a project outright and takes the
 * star alone, so it beats anything else the turn could do.
 * @returns {{standing: number, cardIds: string[]}|null}
 */
function standingWin(state, seat, data) {
  const hand = state.players[seat].hand;
  for (let index = 0; index < (state.standing ?? []).length; index += 1) {
    const standing = state.standing[index];
    const mine = hand.filter((id) => data.deckOf[id] === standing.deck);
    if (mine.length === 0) continue;
    // Never on the last card: the hand rule forbids it and this does not win
    // the game by itself.
    const spare = state.rules.keepOneCard ? hand.length - 1 : hand.length;
    const reachable = slotsForSeat(seat, state.players.length)
      .some((i) => state.slots[i]?.projectId);
    if (!reachable) continue;
    // Try the smallest set first, so it spends as little as it has to.
    for (let take = 1; take <= Math.min(mine.length, spare); take += 1) {
      for (const subset of combinations(mine, take)) {
        const after = {
          ...standing,
          cards: [...standing.cards, ...subset.map((id) => ({ cardId: id, seat }))],
        };
        if (standingIsMet(after, data)) return { standing: index, cardIds: subset };
      }
    }
  }
  return null;
}

/** Every way of taking `take` of these, smallest hands only. */
function combinations(list, take) {
  if (take === 0) return [[]];
  if (take > list.length) return [];
  const out = [];
  const walk = (start, picked) => {
    if (picked.length === take) { out.push([...picked]); return; }
    for (let i = start; i < list.length; i += 1) {
      picked.push(list[i]);
      walk(i + 1, picked);
      picked.pop();
    }
  };
  walk(0, []);
  return out;
}

function pickWork(state, seat, data, patience) {
  // A Changing World card you can complete is a whole project, so it comes
  // before anything else the turn could do with the same cards.
  const grab = standingWin(state, seat, data);
  if (grab) return { type: 'placeOnStanding', seat, standing: grab.standing, cardIds: grab.cardIds };

  const hand = playableHand(state, seat, data);
  const chosen = state.turn.committedSlot;
  if (chosen === -1) return { type: 'endTurn', seat };   // already finished one
  const reachable = slotsForSeat(seat, state.players.length)
    .map((index) => state.slots[index])
    .filter((slot) => slot && slot.projectId)
    .filter((slot) => chosen === null || chosen === undefined || slot.index === chosen);

  // A project finished now is always worth taking, even at some waste.
  let finisher = null;
  for (const slot of reachable) {
    const subset = cheapestFinish(slot, hand, data);
    if (!subset) continue;
    if (!finisher || subset.waste < finisher.waste) {
      finisher = { slot: slot.index, cardIds: subset.cardIds, waste: subset.waste };
    }
  }
  if (finisher && commitAllowed(state, data, seat, state.slots[finisher.slot], finisher.cardIds)) {
    return { type: 'commit', seat, slot: finisher.slot, cardIds: finisher.cardIds };
  }

  // Otherwise feed the one project this seat has settled on, with the cards
  // that carry their weight there. Working on both would strand cards in two
  // half-finished projects and neither would ever be done.
  const slot = homeSlot(state, seat);
  if (slot) {
    const useful = [];
    for (const id of hand) {
      const card = data.cardById[id];
      let helps = 0;
      let wastes = 0;
      for (const stat of STATS) {
        const room = Math.max(0, slot.need[stat] - slot.have[stat]);
        helps += Math.min(card[stat], room);
        wastes += Math.max(0, card[stat] - room);
      }
      if (helps > 0 && helps + patience >= wastes) useful.push(id);
    }
    // "Always keep one card in hand." Hold the least useful one back rather
    // than give up the whole move, which is what a person would do.
    let play = useful;
    while (play.length > 0 && !commitAllowed(state, data, seat, slot, play)) play = play.slice(0, -1);
    if (play.length > 0) return { type: 'commit', seat, slot: slot.index, cardIds: play };
  }

  return { type: 'endTurn', seat };
}

function progress(slot) {
  if (!slot.need) return 0;
  let have = 0;
  let want = 0;
  for (const stat of STATS) {
    have += Math.min(slot.have[stat], slot.need[stat]);
    want += slot.need[stat];
  }
  return want === 0 ? 0 : have / want;
}

/**
 * The cheapest set of cards in hand that finishes this project, measured by
 * points thrown away. Returns null when the hand cannot finish it.
 *
 * Hands stay small, so this looks at every combination up to a sane limit and
 * falls back to a greedy pass on the rare big hand.
 */
function cheapestFinish(slot, hand, data) {
  const need = STATS.map((stat) => Math.max(0, slot.need[stat] - slot.have[stat]));
  if (need.every((n) => n === 0)) return { cardIds: [], waste: 0 };
  const cards = hand.map((id) => ({ id, v: STATS.map((stat) => data.cardById[id][stat]) }));

  const total = [0, 0, 0];
  for (const c of cards) for (let i = 0; i < 3; i += 1) total[i] += c.v[i];
  if (total.some((t, i) => t < need[i])) return null;      // cannot be done at all

  if (cards.length <= 16) {
    let best = null;
    for (let mask = 1; mask < (1 << cards.length); mask += 1) {
      const sum = [0, 0, 0];
      const ids = [];
      for (let i = 0; i < cards.length; i += 1) {
        if (mask & (1 << i)) {
          ids.push(cards[i].id);
          for (let k = 0; k < 3; k += 1) sum[k] += cards[i].v[k];
        }
      }
      if (sum.some((s, i) => s < need[i])) continue;
      const waste = sum.reduce((a, s, i) => a + (s - need[i]), 0);
      if (!best || waste < best.waste || (waste === best.waste && ids.length < best.cardIds.length)) {
        best = { cardIds: ids, waste };
      }
    }
    return best;
  }

  const sum = [0, 0, 0];
  const ids = [];
  for (const c of cards.slice().sort((a, b) => score(b.v, need) - score(a.v, need))) {
    if (need.every((n, i) => sum[i] >= n)) break;
    ids.push(c.id);
    for (let k = 0; k < 3; k += 1) sum[k] += c.v[k];
  }
  if (need.some((n, i) => sum[i] < n)) return null;
  return { cardIds: ids, waste: sum.reduce((a, s, i) => a + (s - need[i]), 0) };
}

function score(v, need) {
  let s = 0;
  for (let i = 0; i < 3; i += 1) s += Math.min(v[i], need[i]);
  return s;
}

/* ----------------------------------------------------- changing world bits */

function botChoice(state, seat, data, pending, legal) {
  const hand = state.players[seat].hand;

  if (pending.kind === 'discardFromHand' || pending.kind === 'everyoneDiscards') {
    // Give up the card that helps the nearby projects least.
    const need = nearbyNeed(state, seat);
    const options = legal.filter((a) => a.cardId);
    options.sort((a, b) => worth(data.cardById[a.cardId], need) - worth(data.cardById[b.cardId], need));
    return options[0] ?? legal[0];
  }

  // "Give it to a player of your choice." Hand it to whoever can do least
  // with it. The bot cannot see anybody's hand, but it can see what the
  // projects each player sits beside are still short of, and a card that
  // feeds nothing is the one you can afford to be generous with.
  if (pending.kind === 'drawAndGive') {
    const card = data.cardById[pending.drawn?.[seat]];
    const options = legal.filter((a) => typeof a.toSeat === 'number');
    if (!card || options.length === 0) return legal[0];
    options.sort((a, b) => worth(card, nearbyNeed(state, a.toSeat)) - worth(card, nearbyNeed(state, b.toSeat)));
    return options[0];
  }

  // Which project to finish outright with a Changing World card. Take the
  // one furthest along, because the cards already in it are the ones that
  // would otherwise be wasted.
  if (pending.kind === 'standingFinish') {
    const options = legal.filter((a) => typeof a.slot === 'number');
    if (options.length === 0) return legal[0];
    options.sort((a, b) => progress(state.slots[b.slot]) - progress(state.slots[a.slot]));
    return options[0];
  }

  // "Choose one unfinished project to send back to the start." The one across
  // the table goes too, so the sum is what matters: wreck the most work that
  // is not yours and the least that is.
  if (pending.kind === 'resetChosenProject') {
    const mine = slotsForSeat(seat, state.players.length);
    const options = legal.filter((a) => typeof a.slot === 'number');
    if (options.length === 0) return legal[0];
    const damage = (index) => {
      const slot = state.slots[index];
      if (!slot?.projectId) return 0;
      return progress(slot) * (mine.includes(index) ? -1 : 1);
    };
    const total = (index) => {
      const diagonal = (index + Math.floor(state.slots.length / 2)) % state.slots.length;
      return damage(index) + (diagonal === index ? 0 : damage(diagonal));
    };
    options.sort((a, b) => total(b.slot) - total(a.slot));
    return options[0];
  }

  if (pending.kind === 'tradeAcross') {
    // Career Fair is not a choice any more: everybody who holds a card they
    // can give, gives one. So the bot picks the card it will miss least
    // rather than deciding whether to take part.
    const need = nearbyNeed(state, seat);
    const canGo = playableHand(state, seat, data);
    if (canGo.length === 0) return { type: 'worldChoice', seat, cardId: null };
    const sorted = canGo.slice().sort((a, b) => worth(data.cardById[a], need) - worth(data.cardById[b], need));
    return { type: 'worldChoice', seat, cardId: sorted[0] };
  }

  return legal[0];
}

function worth(card, need) {
  let w = 0;
  for (const stat of STATS) w += Math.min(card[stat], need[stat]);
  return w;
}

export { isComplete };
