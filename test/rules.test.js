/**
 * The rules of 3Q.
 *
 * These are the promises the board makes to the four people sitting around it,
 * written down so that a change to the numbers or a tidy up of the engine says
 * out loud if it broke one of them. Each test sets up the smallest table it can
 * and then plays real actions through applyAction, because that is the only
 * door the server and the browser ever use.
 *
 * Where a test needs a particular card to come up, it puts that card on top of
 * the draw pile by hand. The shuffle is seeded and honest, but a test that
 * waited for the right card to turn up on its own would be slow and would fail
 * for the wrong reasons the first time somebody edits the deck.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { loadData } from '../shared/engine/load-node.js';
import {
  DECKS,
  STATS,
  applyAction,
  createGame,
  isComplete,
  legalActions,
  overshoot,
  scaleNeed,
  seatsForSlot,
  slotsForSeat,
  viewFor,
} from '../shared/engine/game.js';

const data = loadData();

/** The four people in the room, in seat order. */
function fourPlayers() {
  return [0, 1, 2, 3].map((seat) => ({ id: `p${seat}`, name: `Player ${seat + 1}` }));
}

/**
 * The two rules the game ran on before Kate's playtest notes: a finished
 * project gave a star to both neighbours, and a player could empty their
 * hand. The tests below that are about something else say so with this,
 * so that changing the default did not quietly rewrite what they check.
 * The new defaults have tests of their own further down.
 */
const SHARED_CREDIT = { creditForProject: 'both', keepOneCard: false };

/** A dealt game. The seed is a word so a failing test can be replayed by hand. */
function fresh(seed = 'test-table', settings = undefined) {
  return createGame({ data, seed, players: fourPlayers(), settings });
}

/**
 * A copy of the state with those cards waiting on top of a deck, in the order
 * given. The cards are taken out of every deck first: a Changing World card
 * now lives in a deck of its own, so stacking one somewhere else used to
 * leave a second copy of it where it started.
 */
function stacked(state, deck, ...ids) {
  const copy = structuredClone(state);
  for (const name of DECKS) {
    copy.decks[name].draw = copy.decks[name].draw.filter((id) => !ids.includes(id));
    copy.decks[name].discard = copy.decks[name].discard.filter((id) => !ids.includes(id));
  }
  copy.decks[deck].draw = [...ids, ...copy.decks[deck].draw];
  return copy;
}

/** Hand this seat exactly these cards, and nothing else. */
function holding(state, seat, ...cardIds) {
  const copy = structuredClone(state);
  copy.players[seat].hand = [...cardIds];
  return copy;
}

/** Put the turn straight into the work step, as if the draw had already happened. */
function working(state, seat = 0) {
  const copy = structuredClone(state);
  copy.turn.seat = seat;
  copy.turn.phase = 'work';
  copy.turn.committedSlot = null;
  return copy;
}

/** A whole turn that cannot surprise us: draw one named plain card, then pass. */
function plainTurn(state, seat, cardId) {
  const deck = data.deckOf[cardId];
  const drawn = applyAction(stacked(state, deck, cardId), { type: 'drawCard', seat, deck }, data);
  return applyAction(drawn.state, { type: 'endTurn', seat }, data);
}

const kinds = (events) => events.map((event) => event.type);

/* ------------------------------------------------------------------ setup */

test('a fresh game deals three cards to each of four players and one project into each slot', () => {
  const state = fresh();

  assert.strictEqual(state.players.length, 4, `the table was set for ${state.players.length} people instead of four`);
  for (const player of state.players) {
    assert.strictEqual(
      player.hand.length,
      3,
      `${player.name} was dealt ${player.hand.length} cards to open with instead of three`,
    );
    const decksHeld = player.hand.map((id) => data.deckOf[id]).sort();
    assert.deepStrictEqual(
      decksHeld,
      [...DECKS].sort(),
      `${player.name} should open with one card from each of the three decks and instead holds ${decksHeld.join(', ')}`,
    );
    assert.strictEqual(player.stars, 0, `${player.name} started the game already holding a gold star`);
  }

  assert.strictEqual(state.slots.length, 4, `the board laid out ${state.slots.length} projects instead of four`);
  state.slots.forEach((slot, index) => {
    assert.strictEqual(slot.index, index, `the project in place ${index} thinks it is in place ${slot.index}`);
    assert.ok(slot.projectId, `there is no project card in place ${index}`);
    assert.ok(data.projectById[slot.projectId], `place ${index} holds ${slot.projectId}, which is not a project card`);
    for (const stat of STATS) {
      assert.strictEqual(slot.have[stat], 0, `the project in place ${index} started with ${stat.toUpperCase()} already filled in`);
    }
  });

  const dealt = state.slots.map((slot) => slot.projectId);
  assert.strictEqual(new Set(dealt).size, 4, `the same project was dealt into two places: ${dealt.join(', ')}`);
  assert.strictEqual(state.turn.seat, 0, 'the first turn did not start with the player in seat one');
  assert.strictEqual(state.turn.phase, 'draw', `the game opened in the ${state.turn.phase} step instead of waiting for a draw`);
  assert.strictEqual(state.round, 1, `the game opened on round ${state.round}`);
  assert.strictEqual(state.over, false, 'the game was over before anybody played');
});

test('the same seed deals exactly the same game twice', () => {
  const first = fresh('replay-me');
  const second = fresh('replay-me');
  assert.deepStrictEqual(
    second.players.map((p) => p.hand),
    first.players.map((p) => p.hand),
    'the same seed dealt two different sets of hands, so a logged game could not be replayed',
  );
  assert.deepStrictEqual(
    second.slots.map((s) => s.projectId),
    first.slots.map((s) => s.projectId),
    'the same seed laid out two different boards',
  );
});

/* ------------------------------------------------------------ reach, slots */

test('a seat can reach the two projects beside it and no others', () => {
  assert.deepStrictEqual(slotsForSeat(0, 4), [3, 0], 'seat one should share the projects in places four and one');
  assert.deepStrictEqual(slotsForSeat(1, 4), [0, 1], 'seat two should share the projects in places one and two');
  assert.deepStrictEqual(seatsForSlot(0, 4), [0, 1], 'the project in place one is shared by seats one and two');
  assert.deepStrictEqual(seatsForSlot(3, 4), [3, 0], 'the project in place four is shared by seats four and one');

  const state = working(fresh('reach'), 0);
  const reachable = new Set(
    legalActions(state, 0, data).filter((action) => action.type === 'commit').map((action) => action.slot),
  );
  assert.deepStrictEqual(
    [...reachable].sort(),
    [0, 3],
    `seat one was offered the projects in places ${[...reachable].map((i) => i + 1).join(' and ')}, but it only sits beside places one and four`,
  );

  for (const slot of [1, 2]) {
    assert.throws(
      () => applyAction(state, { type: 'commit', seat: 0, slot, cardIds: [state.players[0].hand[0]] }, data),
      /only work on the two projects beside you/,
      `seat one was allowed to put a card into the project in place ${slot + 1}, which is across the table from them`,
    );
  }
});

/* ----------------------------------------------------------- drawing cards */

test('a card worth nothing in all three stats goes to the discard pile and never into a hand', () => {
  const blanks = ['research-01', 'research-06', 'research-13'];
  for (const cardId of blanks) {
    const card = data.cardById[cardId];
    assert.deepStrictEqual(
      STATS.map((stat) => card[stat]),
      [0, 0, 0],
      `this test expects ${cardId} to be worth nothing, but the data file now gives it points`,
    );

    // The hand is set by hand here so the card we are watching cannot already
    // be sitting in it from the opening deal.
    const state = stacked(holding(fresh('blank'), 0, 'class-01', 'social-01'), 'research', cardId);
    const held = state.players[0].hand.length;
    const { state: after, events } = applyAction(state, { type: 'drawCard', seat: 0, deck: 'research' }, data);

    assert.ok(
      !after.players[0].hand.includes(cardId),
      `${card.title} is worth nothing and should have been read out and thrown away, but it went into the hand`,
    );
    assert.strictEqual(
      after.players[0].hand.length,
      held,
      `the hand changed size after drawing ${card.title}, which should leave the hand exactly as it was`,
    );
    assert.ok(
      after.decks.research.discard.includes(cardId),
      `${card.title} did not reach the research discard pile`,
    );
    const thrown = events.find((event) => event.type === 'cardDiscarded');
    assert.strictEqual(
      thrown?.reason,
      'worthNothing',
      `the screen was never told that ${card.title} was thrown away for being worth nothing`,
    );
    assert.strictEqual(after.turn.phase, 'work', 'the turn should move on to the work step after a card worth nothing');
  }
});

test("Writer's block still skips your next turn even though it is worth nothing", () => {
  const card = data.cardById['research-15'];
  assert.deepStrictEqual(
    STATS.map((stat) => card[stat]),
    [0, 0, 0],
    'this test is about a card worth nothing, but Writer\'s block now carries points',
  );

  const drawn = applyAction(
    stacked(fresh('writers-block'), 'research', 'research-15'),
    { type: 'drawCard', seat: 0, deck: 'research' },
    data,
  );

  assert.ok(
    drawn.state.decks.research.discard.includes('research-15'),
    'Writer\'s block is worth nothing, so it should have gone to the discard pile',
  );
  assert.strictEqual(
    drawn.state.players[0].skipNextTurn,
    true,
    'Writer\'s block was thrown away for being worth nothing and its words were thrown away with it, so nobody is sitting out a turn',
  );
  assert.ok(kinds(drawn.events).includes('skipQueued'), 'the screen was never told that a turn is about to be missed');

  // Play the way round the table and check the skip really happens.
  let state = applyAction(drawn.state, { type: 'endTurn', seat: 0 }, data).state;
  state = plainTurn(state, 1, 'class-01').state;
  state = plainTurn(state, 2, 'class-02').state;
  const lastLap = plainTurn(state, 3, 'class-04');

  assert.ok(
    kinds(lastLap.events).includes('turnSkipped'),
    'the table came back round to the player with Writer\'s block and nobody was skipped',
  );
  assert.strictEqual(
    lastLap.state.turn.seat,
    1,
    `the turn went to seat ${lastLap.state.turn.seat + 1}, but seat one is sitting this round out so it should have gone to seat two`,
  );
  assert.strictEqual(lastLap.state.round, 2, `the table is on round ${lastLap.state.round} after one lap instead of round two`);
  assert.strictEqual(
    lastLap.state.players[0].skipNextTurn,
    false,
    'the missed turn was never cleared, so that player would sit out for ever',
  );
});

test('Bail on a hangout asks you to discard a social card', () => {
  const start = holding(fresh('bail'), 0, 'social-01', 'class-01');
  const { state, events } = applyAction(
    stacked(start, 'research', 'research-03'),
    { type: 'drawCard', seat: 0, deck: 'research' },
    data,
  );

  assert.strictEqual(state.turn.phase, 'choose', `the turn went to the ${state.turn.phase} step instead of waiting for a social card to be given up`);
  assert.strictEqual(state.turn.pending?.kind, 'discardFromHand', 'nothing is waiting on the player to choose a card');
  assert.strictEqual(state.turn.pending?.deck, 'social', 'the card asks for a social card and the game asked for something else');
  const ask = events.find((event) => event.type === 'askDiscard');
  assert.deepStrictEqual(ask?.choices, ['social-01'], 'the screen was offered the wrong cards to choose between');

  assert.throws(
    () => applyAction(state, { type: 'discardFromHand', seat: 0, cardId: 'class-01' }, data),
    /not a social card/,
    'a class card was accepted in answer to a card that asks for a social card',
  );

  const answered = applyAction(state, { type: 'discardFromHand', seat: 0, cardId: 'social-01' }, data);
  assert.ok(
    !answered.state.players[0].hand.includes('social-01'),
    'the social card was chosen but it is still in the hand',
  );
  assert.ok(
    answered.state.decks.social.discard.includes('social-01'),
    'the social card left the hand but never reached the social discard pile',
  );
  assert.strictEqual(answered.state.turn.phase, 'work', 'the turn did not move on to the work step once the card was given up');
});

test('Bail on a hangout just moves on when you are holding no social card', () => {
  const start = holding(fresh('bail-empty'), 0, 'class-01', 'class-02');
  const { state } = applyAction(
    stacked(start, 'research', 'research-03'),
    { type: 'drawCard', seat: 0, deck: 'research' },
    data,
  );

  assert.strictEqual(
    state.turn.phase,
    'work',
    `the player was holding no social card, so there was nothing to choose, but the turn stopped in the ${state.turn.phase} step`,
  );
  assert.strictEqual(state.turn.pending, null, 'the game is still waiting for an answer that the player cannot give');
  assert.ok(
    state.players[0].hand.includes('research-03'),
    'the card that was drawn should still be in the hand, because it is worth two points of IQ',
  );
});

test('Stay up too late and sleep through class takes a class card from your hand', () => {
  const start = holding(fresh('sleep'), 0, 'class-03', 'social-01');
  const { state, events } = applyAction(
    stacked(start, 'social', 'social-11'),
    { type: 'drawCard', seat: 0, deck: 'social' },
    data,
  );

  assert.strictEqual(state.turn.phase, 'choose', `the turn went to the ${state.turn.phase} step instead of asking for a class card`);
  assert.strictEqual(state.turn.pending?.deck, 'class', 'the game asked for the wrong kind of card');
  const ask = events.find((event) => event.type === 'askDiscard');
  assert.deepStrictEqual(ask?.choices, ['class-03'], 'the screen was offered the wrong cards to choose between');

  const answered = applyAction(state, { type: 'discardFromHand', seat: 0, cardId: 'class-03' }, data);
  assert.ok(answered.state.decks.class.discard.includes('class-03'), 'the class card never reached the class discard pile');
  assert.ok(
    answered.state.players[0].hand.includes('social-11'),
    'the card that was drawn is worth two EQ and two FQ, so it should stay in the hand',
  );
});

test('Stay up too late and sleep through class does nothing at all if you hold no class card', () => {
  const start = holding(fresh('sleep-later'), 0, 'social-01');
  const slept = applyAction(
    stacked(start, 'social', 'social-11'),
    { type: 'drawCard', seat: 0, deck: 'social' },
    data,
  );

  assert.strictEqual(slept.state.turn.phase, 'work', 'there was no class card to give up, so the turn should have moved straight on');
  assert.strictEqual(slept.state.turn.pending, null, 'the game is waiting for a card the player does not have');

  // Round the table and back, then draw a class card. It is an ordinary card
  // now: the debt this card used to leave behind was taken out of the rules.
  let state = applyAction(slept.state, { type: 'endTurn', seat: 0 }, data).state;
  state = plainTurn(state, 1, 'class-01').state;
  state = plainTurn(state, 2, 'class-02').state;
  state = plainTurn(state, 3, 'class-04').state;
  assert.strictEqual(state.turn.seat, 0, 'the table did not come back round to the player who slept through class');

  const held = state.players[0].hand.length;
  const back = applyAction(stacked(state, 'class', 'class-03'), { type: 'drawCard', seat: 0, deck: 'class' }, data);

  assert.ok(
    back.state.players[0].hand.includes('class-03'),
    'the class card drawn later should simply be kept, and it was taken away',
  );
  assert.strictEqual(back.state.players[0].hand.length, held + 1, 'the hand should have grown by the card that was drawn');
  assert.ok(
    !back.state.decks.class.discard.includes('class-03'),
    'the class card went to the discard pile, so the old debt is still being collected',
  );
});

test('an empty deck that cannot be reshuffled says so instead of dealing nothing', () => {
  const state = structuredClone(fresh('empty-deck'));
  state.rules.reshuffleDiscards = false;
  state.decks.social.draw = [];
  state.decks.social.discard = [];

  const { state: after, events } = applyAction(state, { type: 'drawCard', seat: 0, deck: 'social' }, data);
  assert.ok(kinds(events).includes('deckEmpty'), 'the social deck was empty and the screen was never told');
  assert.strictEqual(after.turn.phase, 'work', 'an empty deck should still let the turn carry on to the work step');
});

/* ------------------------------------------------------------ committing */

test('you can only work on one project per turn', () => {
  const state = holding(working(fresh('one-project', SHARED_CREDIT), 0), 0, 'class-01', 'class-02');
  const first = applyAction(state, { type: 'commit', seat: 0, slot: 3, cardIds: ['class-01'] }, data);

  assert.strictEqual(first.state.turn.committedSlot, 3, 'the game did not remember which project this turn is about');
  assert.throws(
    () => applyAction(first.state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-02'] }, data),
    /One project per turn/,
    'a player put cards into both of the projects beside them in the same turn',
  );

  const more = applyAction(first.state, { type: 'commit', seat: 0, slot: 3, cardIds: ['class-02'] }, data);
  assert.strictEqual(
    more.state.slots[3].cards.length,
    2,
    'adding a second card to the project already chosen this turn should be fine, and it was not',
  );
});

test('a finished project will not take more cards, not even the one that replaces it', () => {
  let state = fresh('no-refill');
  state = working(state, 0);
  state = holding(state, 0, 'class-12', 'social-01', 'class-03');
  state.slots[0].need = { iq: 3, eq: 2, fq: 2 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  const done = applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12', 'social-01'] }, data);
  assert.ok(kinds(done.events).includes('projectFinished'), 'the project was filled up and nobody noticed');
  assert.ok(done.state.slots[0].projectId, 'no fresh project was laid out in the empty place');
  assert.strictEqual(
    done.state.turn.committedSlot,
    -1,
    'the turn should be closed for building once the project is done',
  );

  assert.throws(
    () => applyAction(done.state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-03'] }, data),
    /One project per turn/,
    'cards were poured into the new project card in the same turn that finished the old one',
  );
  assert.throws(
    () => applyAction(done.state, { type: 'commit', seat: 0, slot: 3, cardIds: ['class-03'] }, data),
    /One project per turn/,
    'a player finished one project and then started on the other one in the same turn',
  );
});

test('finishing a project gives a gold star to both of the players who share it', () => {
  let state = fresh('two-stars', SHARED_CREDIT);
  state = working(state, 0);
  state = holding(state, 0, 'class-12', 'social-01');
  state.slots[0].need = { iq: 3, eq: 2, fq: 2 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };
  const projectId = state.slots[0].projectId;

  const { state: after, events } = applyAction(
    state,
    { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12', 'social-01'] },
    data,
  );

  assert.deepStrictEqual(
    after.players.map((player) => player.stars),
    [1, 1, 0, 0],
    `the project in place one is shared by seats one and two, and the stars came out as ${after.players.map((p) => p.stars).join(', ')}`,
  );
  const finished = events.find((event) => event.type === 'projectFinished');
  assert.deepStrictEqual(finished?.partners, [0, 1], 'the wrong pair of players was named as the builders');
  assert.strictEqual(finished?.projectId, projectId, 'the wrong project was reported as finished');
  assert.strictEqual(
    events.filter((event) => event.type === 'starAwarded').length,
    2,
    'the screen should see two stars handed out, one for each partner',
  );
  assert.strictEqual(after.finished.length, 1, 'the finished project was not written into the record of the game');
  assert.deepStrictEqual(after.finished[0].partners, [0, 1], 'the record of the game names the wrong partners');
});

test('finishing a project deals a new one into the slot and sends the spent cards to their discard piles', () => {
  let state = fresh('refill', SHARED_CREDIT);
  state = working(state, 0);
  state = holding(state, 0, 'class-12', 'social-01');
  state.slots[0].need = { iq: 3, eq: 2, fq: 2 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };
  const oldProject = state.slots[0].projectId;
  const waiting = state.projectDraw.length;

  const { state: after, events } = applyAction(
    state,
    { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12', 'social-01'] },
    data,
  );
  const slot = after.slots[0];

  assert.notStrictEqual(slot.projectId, oldProject, 'the finished project is still sitting on the board');
  assert.ok(slot.projectId, 'the place where the finished project sat is empty');
  assert.strictEqual(slot.index, 0, 'the fresh project thinks it is in a different place on the board');
  assert.deepStrictEqual(slot.have, { iq: 0, eq: 0, fq: 0 }, 'the fresh project started with points already on it');
  assert.deepStrictEqual(slot.cards, [], 'the fresh project started with cards already on it');
  assert.strictEqual(after.projectDraw.length, waiting - 1, 'the project deck was not drawn from');
  assert.ok(after.projectDiscard.includes(oldProject), 'the finished project card was not set aside');
  assert.ok(kinds(events).includes('projectDealt'), 'the screen was never told that a new project came out');

  assert.ok(
    after.decks.class.discard.includes('class-12'),
    'a class card spent on the project did not go back to the class discard pile',
  );
  assert.ok(
    after.decks.social.discard.includes('social-01'),
    'a social card spent on the project did not go back to the social discard pile',
  );
});

test('a project counts as done only when all three stats are met, and extra points are counted as waste', () => {
  const slot = { index: 0, projectId: 'x', need: { iq: 3, eq: 2, fq: 2 }, have: { iq: 3, eq: 2, fq: 1 }, cards: [] };
  assert.strictEqual(isComplete(slot), false, 'a project one point short of its FQ was treated as finished');
  slot.have.fq = 2;
  assert.strictEqual(isComplete(slot), true, 'a project with all three stats met was not treated as finished');
  assert.strictEqual(overshoot(slot), 0, 'a project filled exactly should waste nothing');
  slot.have = { iq: 5, eq: 2, fq: 4 };
  assert.strictEqual(overshoot(slot), 4, `two spare IQ and two spare FQ should count as four points of waste, and it came to ${overshoot(slot)}`);
});

/* ---------------------------------------------------------- project sizes */

test('the short game setting really does shrink the numbers', () => {
  const kate = fresh('sizes');
  const short = fresh('sizes', { defaultProjectSize: 'short' });

  assert.deepStrictEqual(
    short.slots.map((slot) => slot.projectId),
    kate.slots.map((slot) => slot.projectId),
    'the same seed should lay out the same projects whatever size setting is chosen',
  );

  let kateTotal = 0;
  let shortTotal = 0;
  kate.slots.forEach((slot, index) => {
    const base = data.projectById[slot.projectId];
    for (const stat of STATS) {
      const wanted = Math.max(1, Math.round(base[stat] * 0.6));
      assert.strictEqual(
        short.slots[index].need[stat],
        wanted,
        `in a short game ${base.title} should ask for ${wanted} ${stat.toUpperCase()} and it asks for ${short.slots[index].need[stat]}`,
      );
      assert.ok(
        short.slots[index].need[stat] <= slot.need[stat],
        `the short game asks for more ${stat.toUpperCase()} on ${base.title} than Kate's own numbers do`,
      );
      kateTotal += slot.need[stat];
      shortTotal += short.slots[index].need[stat];
    }
  });
  assert.ok(
    shortTotal < kateTotal,
    `a short game should be smaller overall, and the four projects add up to ${shortTotal} points against ${kateTotal} for Kate's numbers`,
  );
});

test('no project ever asks for less than one point in a stat', () => {
  for (const project of data.projects) {
    for (const scale of [0.6, 0.1, 0.01, 0]) {
      const need = scaleNeed(project, scale, 1);
      for (const stat of STATS) {
        assert.ok(
          need[stat] >= 1,
          `shrunk to ${scale} of its size, ${project.title} asks for ${need[stat]} ${stat.toUpperCase()}, so it would come free`,
        );
      }
    }
  }
  assert.deepStrictEqual(
    scaleNeed({ iq: 0, eq: 0, fq: 0 }, 1, 1),
    { iq: 1, eq: 1, fq: 1 },
    'a project written down as worth nothing should still ask for one point in each stat',
  );
});

test('the statScale setting shrinks only the stat it names', () => {
  const kate = fresh('stat-scale');
  const easier = fresh('stat-scale', { defaultProjectSize: 'easier-eq' });

  assert.deepStrictEqual(easier.scale, { iq: 1, eq: 0.5, fq: 1 }, 'the easier EQ setting did not come through as halving EQ alone');

  kate.slots.forEach((slot, index) => {
    const base = data.projectById[slot.projectId];
    const now = easier.slots[index].need;
    assert.strictEqual(now.iq, slot.need.iq, `${base.title} should keep its IQ when only EQ is made cheaper`);
    assert.strictEqual(now.fq, slot.need.fq, `${base.title} should keep its FQ when only EQ is made cheaper`);
    assert.strictEqual(
      now.eq,
      Math.max(1, Math.round(base.eq * 0.5)),
      `${base.title} should ask for half its EQ under the easier EQ setting and it asks for ${now.eq}`,
    );
    assert.ok(now.eq < slot.need.eq, `${base.title} was supposed to get easier on EQ and it did not move`);
  });
});

/* ------------------------------------------------------------------ stars */

test('three stars ends the game', () => {
  let state = fresh('three-stars', SHARED_CREDIT);
  state = working(state, 0);
  state = holding(state, 0, 'class-12');
  state.players[0].stars = 2;
  state.slots[0].need = { iq: 1, eq: 1, fq: 1 };
  state.slots[0].have = { iq: 0, eq: 1, fq: 1 };

  const { state: after, events } = applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data);

  assert.strictEqual(after.players[0].stars, 3, `the third star was not handed over, the player has ${after.players[0].stars}`);
  assert.strictEqual(after.over, true, 'a player reached three stars and the game carried on');
  assert.strictEqual(after.winner, 0, `the winner came out as ${JSON.stringify(after.winner)} instead of the player in seat one`);
  assert.strictEqual(after.turn.phase, 'over', `the turn is in the ${after.turn.phase} step after the game ended`);
  const ending = events.find((event) => event.type === 'gameOver');
  assert.deepStrictEqual(ending?.stars, [3, 1, 0, 0], 'the final scores were reported wrongly');

  assert.throws(
    () => applyAction(after, { type: 'drawCard', seat: 1, deck: 'class' }, data),
    /the game is over/,
    'play carried on after somebody had already won',
  );
});

test('two partners crossing on the same project share the win by default', () => {
  const after = crossTogether('shared');
  assert.deepStrictEqual(
    after.winner,
    [0, 1],
    `both partners finished on three stars, so by default they win together, and the winner came out as ${JSON.stringify(after.winner)}`,
  );
  assert.strictEqual(after.over, true, 'the game did not end when two players reached three stars');
});

test('two partners crossing on the same project give the win to the finisher under that setting', () => {
  const after = crossTogether('finisher');
  assert.strictEqual(
    after.winner,
    0,
    `under the finisher setting the player who placed the last card wins alone, and the winner came out as ${JSON.stringify(after.winner)}`,
  );
  assert.deepStrictEqual(
    after.players.map((player) => player.stars),
    [3, 3, 0, 0],
    'both partners should still hold three stars even though only one of them wins',
  );
});

/** Seat one and seat two both reach their third star on the project they share. */
function crossTogether(tieBreak) {
  let state = fresh(`tie-${tieBreak}`, SHARED_CREDIT);
  state = working(state, 0);
  state = holding(state, 0, 'class-12');
  state.rules.tieBreak = tieBreak;
  state.players[0].stars = 2;
  state.players[1].stars = 2;
  state.slots[0].need = { iq: 1, eq: 1, fq: 1 };
  state.slots[0].have = { iq: 0, eq: 1, fq: 1 };
  return applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data).state;
}

/* ------------------------------------------------------------------ views */

test('viewFor hides the other hands and keeps your own', () => {
  const state = fresh('views');
  const view = viewFor(state, 1);

  assert.deepStrictEqual(
    view.players[1].hand,
    state.players[1].hand,
    'a player cannot see their own hand in the view they are sent',
  );
  assert.strictEqual(view.youAre, 1, 'the view does not say which seat it was made for');

  for (const seat of [0, 2, 3]) {
    assert.deepStrictEqual(
      view.players[seat].hand,
      [],
      `the cards held by ${state.players[seat].name} were sent down the wire, so anyone watching the traffic could read them`,
    );
    assert.strictEqual(
      view.players[seat].handCount,
      state.players[seat].hand.length,
      `the view should still say how many cards ${state.players[seat].name} is holding`,
    );
  }

  for (const deck of DECKS) {
    assert.deepStrictEqual(view.decks[deck].draw, [], `the order of the ${deck} draw pile was sent to the players`);
    assert.strictEqual(
      view.decks[deck].drawCount,
      state.decks[deck].draw.length,
      `the view should still say how many ${deck} cards are left to draw`,
    );
  }
  assert.deepStrictEqual(view.projectDraw, [], 'the order of the project deck was sent to the players');
  assert.strictEqual(view.rng.s, 0, 'the seeded random state was sent to the players, who could read the deck from it');

  const spectator = viewFor(state, null);
  for (const player of spectator.players) {
    assert.deepStrictEqual(player.hand, [], `a spectator can see the cards held by ${player.name}`);
  }
});

test('viewFor leaves the real game untouched', () => {
  const state = fresh('views-safe');
  const before = JSON.stringify(state);
  viewFor(state, 2);
  assert.strictEqual(JSON.stringify(state), before, 'making a view for one seat changed the real game');
});

/* ------------------------------------------------------- purity and refusals */

test('applyAction never changes the state it was given', () => {
  const start = holding(working(stacked(fresh('pure', SHARED_CREDIT), 'class', 'class-03'), 0), 0, 'class-12', 'social-01');
  start.slots[0].need = { iq: 3, eq: 2, fq: 2 };
  start.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  const moves = [
    ['ending a turn', { type: 'endTurn', seat: 0 }],
    ['putting one card into a project', { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }],
    ['finishing a project', { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12', 'social-01'] }],
  ];

  for (const [what, action] of moves) {
    const before = JSON.stringify(start);
    const { state: after } = applyAction(start, action, data);
    assert.strictEqual(JSON.stringify(start), before, `${what} changed the state it was handed instead of returning a new one`);
    assert.notStrictEqual(after, start, `${what} handed back the very same object, so nothing could tell the two apart`);
  }

  const drawFrom = structuredClone(start);
  drawFrom.turn.phase = 'draw';
  const beforeDraw = JSON.stringify(drawFrom);
  applyAction(drawFrom, { type: 'drawCard', seat: 0, deck: 'class' }, data);
  assert.strictEqual(JSON.stringify(drawFrom), beforeDraw, 'drawing a card changed the state it was handed');
});

test('an illegal action throws rather than quietly doing nothing', () => {
  const waiting = fresh('illegal');
  const atWork = holding(working(waiting, 0), 0, 'class-01');

  const refusals = [
    ['putting cards into a project before drawing', waiting, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-01'] }, /work step/],
    ['drawing for somebody else', waiting, { type: 'drawCard', seat: 2, deck: 'class' }, /not your turn/],
    ['drawing from a deck that does not exist', waiting, { type: 'drawCard', seat: 0, deck: 'naps' }, /no such deck/],
    ['ending a turn before drawing', waiting, { type: 'endTurn', seat: 0 }, /still have to draw/],
    ['drawing twice in one turn', atWork, { type: 'drawCard', seat: 0, deck: 'class' }, /draw step/],
    ['putting in a card that is not in your hand', atWork, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-18'] }, /not in your hand/],
    ['putting in no cards at all', atWork, { type: 'commit', seat: 0, slot: 0, cardIds: [] }, /at least one card/],
    ['reaching across the table', atWork, { type: 'commit', seat: 0, slot: 2, cardIds: ['class-01'] }, /beside you/],
    ['answering a question nobody asked', atWork, { type: 'discardFromHand', seat: 0, cardId: 'class-01' }, /nothing is waiting/],
    ['answering a Changing World card that is not open', atWork, { type: 'worldChoice', seat: 0, cardId: 'class-01' }, /no Changing World card is open/],
    ['an action the engine has never heard of', atWork, { type: 'orderPizza', seat: 0 }, /unknown action/],
  ];

  for (const [what, state, action, expected] of refusals) {
    assert.throws(
      () => applyAction(state, action, data),
      expected,
      `${what} was allowed through, so the game would quietly drift out of step with the players`,
    );
  }
});

/* --------------------------------------------------------- changing world */

test('Campus Festival deals two social cards each, or as many as the deck has left', () => {
  // Kate's doc moved this from one card to two. The count on the effect is
  // what says so, and before this it was written down and ignored.
  const howMany = data.changingWorldById['campus-festival'].effect.count;
  assert.strictEqual(howMany, 2, 'the festival card no longer asks for two cards');

  const start = stacked(fresh('festival'), 'research', 'campus-festival');
  const before = start.players.map((player) => player.hand.length);

  // Two each is eight cards, and the social deck is twelve with four already
  // dealt into hands, so an early festival can run it dry. That is the game,
  // not a fault: the card hands out what there is. The test says what the
  // deck could give rather than assuming it could give everything.
  const available = [...start.decks.social.draw, ...start.decks.social.discard]
    .filter((id) => !data.changingWorldById[id]).length;
  const wanted = start.players.length * howMany;

  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  assert.ok(kinds(events).includes('worldDrawn'), 'the screen was never told that the world changed');

  const dealt = events.filter((event) => event.type === 'cardDrawn' && event.fromWorld);
  assert.strictEqual(
    dealt.length,
    Math.min(wanted, available),
    `the festival wanted ${wanted} social cards, the deck could give ${available}, and it dealt ${dealt.length}`,
  );
  for (const event of dealt) {
    assert.strictEqual(data.deckOf[event.cardId], 'social', `the festival handed out a ${data.deckOf[event.cardId]} card`);
  }

  // Whatever each player got, they got it, and nobody got more than asked.
  state.players.forEach((player, seat) => {
    const got = player.hand.length - before[seat];
    assert.ok(got >= 0 && got <= howMany, `${player.name} picked up ${got} cards at a festival that hands out ${howMany}`);
    assert.strictEqual(
      got,
      dealt.filter((event) => event.seat === seat).length,
      `${player.name}'s hand and the events the screen saw disagree`,
    );
  });
  assert.strictEqual(
    state.players[0].hand.length - before[0], howMany,
    'the first player to be dealt to should always get the full two',
  );

  assert.ok(kinds(events).includes('worldResolved'), 'the Changing World card never closed');
  assert.strictEqual(state.turn.seat, 0, 'somebody else took over the turn after the festival');
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew the festival should draw again, and the turn moved on without them');
  assert.deepStrictEqual(state.worldPlayed, ['campus-festival'], 'the game did not write down which Changing World card was played');
});

test('AI Boom asks every player holding a class card to give one up, then the same player draws again', () => {
  const start = stacked(fresh('ai-boom'), 'class', 'ai-boom');
  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'class' }, data);

  assert.strictEqual(state.turn.phase, 'world', `the table went to the ${state.turn.phase} step instead of waiting on everybody`);
  assert.deepStrictEqual(
    state.turn.pending?.waiting,
    [0, 1, 2, 3],
    'everybody opened with a class card, so the game should be waiting on all four of them',
  );
  const ask = events.find((event) => event.type === 'askWorldDiscard');
  assert.strictEqual(ask?.deck, 'class', 'the screen was told to ask for the wrong kind of card');

  // Everyone answers in turn. Nobody may answer twice, and a seat that is not
  // the one taking the turn still has to be able to reply.
  let now = state;
  const givenUp = [];
  for (const seat of [1, 3, 0, 2]) {
    const choices = legalActions(now, seat, data);
    assert.strictEqual(
      choices.length,
      1,
      `${now.players[seat].name} holds one class card, so there should be one way to answer AI Boom and there are ${choices.length}`,
    );
    givenUp.push(choices[0].cardId);
    now = applyAction(now, choices[0], data).state;
    if (now.turn.pending) {
      assert.throws(
        () => applyAction(now, choices[0], data),
        /already answered/,
        `${now.players[seat].name} was allowed to answer AI Boom twice`,
      );
    }
  }

  for (const cardId of givenUp) {
    assert.ok(now.decks.class.discard.includes(cardId), `${cardId} was given up to AI Boom and never reached the discard pile`);
  }
  for (const player of now.players) {
    assert.ok(
      !player.hand.some((id) => data.deckOf[id] === 'class'),
      `${player.name} opened with one class card and is still holding one after AI Boom`,
    );
  }
  assert.strictEqual(now.turn.seat, 0, 'somebody else took over the turn after AI Boom');
  assert.strictEqual(now.turn.phase, 'draw', 'the player who drew AI Boom should draw again');
  assert.strictEqual(now.turn.pending, null, 'the table is still waiting on an answer that has already been given');
});

test('AI Boom simply moves on when nobody is holding a class card', () => {
  let start = fresh('ai-boom-empty');
  for (const player of start.players) player.hand = player.hand.filter((id) => data.deckOf[id] !== 'class');
  start = stacked(start, 'class', 'ai-boom');

  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'class' }, data);
  assert.strictEqual(state.turn.phase, 'draw', 'nobody had a class card to give up, so the drawer should just draw again');
  assert.deepStrictEqual(kinds(events), ['worldDrawn', 'worldResolved'], 'the table was asked for something nobody could give');
});

test('Career Fair makes everybody swap a card across the table, then the same player draws again', () => {
  const start = stacked(fresh('trade-day'), 'research', 'trade-day');
  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  assert.strictEqual(state.turn.phase, 'world', `the table went to the ${state.turn.phase} step instead of calling the trade`);
  assert.deepStrictEqual(state.turn.pending?.waiting, [0, 1, 2, 3], 'everybody has to hand a card over');
  assert.ok(kinds(events).includes('askTrade'), 'the screen was never told to ask for a card');

  // Kate asked for this to stop being a choice: everybody trades.
  assert.throws(
    () => applyAction(state, { type: 'worldChoice', seat: 1, cardId: null }, data),
    /trade/i,
    'a player holding three cards was allowed to sit Career Fair out',
  );

  const offered = state.players.map((player) => player.hand[0]);
  let now = state;
  let last = null;
  for (const seat of [0, 1, 2, 3]) {
    last = applyAction(now, { type: 'worldChoice', seat, cardId: offered[seat] }, data);
    now = last.state;
  }

  // Seat 0 sits across from seat 2, and seat 1 across from seat 3.
  for (const [from, to] of [[0, 2], [2, 0], [1, 3], [3, 1]]) {
    assert.ok(
      now.players[to].hand.includes(offered[from]),
      `${now.players[from].name} handed a card across the table and ${now.players[to].name} never received it`,
    );
    assert.ok(
      !now.players[from].hand.includes(offered[from]),
      `${now.players[from].name} handed a card over and is still holding it`,
    );
  }

  const traded = last.events.filter((event) => event.type === 'traded');
  assert.strictEqual(traded.length, 2, 'both pairs trade now, so the screen should have been told about two swaps');
  assert.strictEqual(now.turn.seat, 0, 'somebody else took over the turn after Career Fair');
  assert.strictEqual(now.turn.phase, 'draw', 'the player who drew Career Fair should draw again');
  for (const player of now.players) {
    assert.strictEqual(player.hand.length, 3, `${player.name} ended Career Fair holding ${player.hand.length} cards instead of three`);
  }
});

test('a Changing World card can be answered by a player whose turn it is not', () => {
  const start = stacked(fresh('world-others'), 'class', 'ai-boom');
  const { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'class' }, data);
  const theirCard = state.players[2].hand.find((id) => data.deckOf[id] === 'class');

  const answered = applyAction(state, { type: 'worldChoice', seat: 2, cardId: theirCard }, data);
  assert.ok(
    !answered.state.players[2].hand.includes(theirCard),
    'a Changing World card asks the whole table, so a player away from the turn still has to be able to answer',
  );
  assert.deepStrictEqual(
    answered.state.turn.pending?.waiting,
    [0, 1, 3],
    'the game did not cross that player off the list of people it is waiting for',
  );
});

/* --------------------------------------------- the rules from the playtest */

test('nobody starts holding a card that makes them discard another card', () => {
  // "I think we need to make a rule that the cards that say discard another
  // card cannot be in the initial 3 that you pull." There is nothing in front
  // of you on the first turn, so the card asks for something you cannot give.
  const asksForADiscard = (id) => data.cardById[id]?.effect?.kind === 'discardFromHand';
  const everyOne = DECKS.flatMap((deck) => data.decks[deck].cards)
    .filter((card) => card.effect?.kind === 'discardFromHand')
    .map((card) => card.id);
  assert.ok(everyOne.length > 0, 'the decks hold no discard cards, so this rule tests nothing');

  for (let i = 0; i < 80; i += 1) {
    const state = fresh(`opening-${i}`);
    for (const player of state.players) {
      const bad = player.hand.filter(asksForADiscard);
      assert.deepStrictEqual(
        bad, [],
        `on seed "opening-${i}" a player started holding ${JSON.stringify(bad)}`,
      );
    }
  }
});

test('a discard card dealt past at the start stays in its deck rather than going missing', () => {
  // It goes back to the bottom of its own deck, not to the discard pile: it
  // is a perfectly good card later, when there is something to discard.
  for (let i = 0; i < 40; i += 1) {
    const state = fresh(`opening-keep-${i}`);
    const everywhere = [
      ...DECKS.flatMap((deck) => [...state.decks[deck].draw, ...state.decks[deck].discard]),
      ...state.players.flatMap((player) => player.hand),
    ];
    for (const deck of DECKS) {
      for (const card of data.decks[deck].cards) {
        assert.ok(
          everywhere.includes(card.id),
          `on seed "opening-keep-${i}" the card ${card.id} is not anywhere in the game`,
        );
      }
    }
  }
});

test('by default only the player who turns a project in takes the star', () => {
  let state = fresh('credit-finisher');
  state = working(state, 0);
  state = holding(state, 0, 'class-12', 'social-01', 'class-01');
  state.slots[0].need = { iq: 3, eq: 2, fq: 2 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  const { state: after, events } = applyAction(
    state,
    { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12', 'social-01'] },
    data,
  );

  assert.deepStrictEqual(
    after.players.map((p) => p.stars),
    [1, 0, 0, 0],
    'the player who placed the last card should take the star on their own',
  );
  const finished = events.find((e) => e.type === 'projectFinished');
  assert.deepStrictEqual(finished.takers, [0], 'the finished project named the wrong taker');
  assert.deepStrictEqual(
    finished.partners, [0, 1],
    'the two neighbours who share the project should still be recorded, whoever was credited',
  );
});

test('you cannot put your last card into a project', () => {
  // "You must always have at least one card in your hand."
  let state = fresh('keep-one');
  state = working(state, 0);
  state = holding(state, 0, 'class-12');
  state.slots[0].need = { iq: 9, eq: 9, fq: 9 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  assert.throws(
    () => applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data),
    /Keep one card in hand/,
    'a player emptied their hand on a project that was nowhere near finished',
  );
  assert.ok(
    !legalActions(state, 0, data).some((a) => a.type === 'commit'),
    'the rules still offered a commit that would empty the hand',
  );
});

test('you can put your last card down when it is the card that wins the game', () => {
  let state = fresh('keep-one-win');
  state = working(state, 0);
  state = holding(state, 0, 'class-12');
  state.players[0].stars = 2;
  state.slots[0].need = { iq: 1, eq: 1, fq: 1 };
  state.slots[0].have = { iq: 0, eq: 1, fq: 1 };

  const { state: after } = applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data);
  assert.strictEqual(after.players[0].hand.length, 0, 'the winning card should have left the hand');
  assert.strictEqual(after.over, true, 'the game should be over');
  assert.strictEqual(after.winner, 0, `the winner came out as ${JSON.stringify(after.winner)}`);
});

test('the hand rule can be switched off', () => {
  let state = fresh('keep-one-off', { keepOneCard: false });
  state = working(state, 0);
  state = holding(state, 0, 'class-12');
  state.slots[0].need = { iq: 9, eq: 9, fq: 9 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  const { state: after } = applyAction(state, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data);
  assert.strictEqual(after.players[0].hand.length, 0, 'with the rule off the hand should be allowed to empty');
});

/* --------------------------------------------- the new Changing World cards */

test('AI Advances sweeps every unfinished project off the board and replaces it', () => {
  let start = stacked(fresh('ai-advances'), 'research', 'ai-advances');
  // Put a card into one of the projects, so there is work to lose.
  start = holding(working(start, 0), 0, 'class-12', 'class-01');
  start = applyAction(start, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data).state;
  const before = start.slots.map((slot) => slot.projectId);
  const placed = start.slots[0].cards.map((entry) => entry.cardId);
  assert.ok(placed.length > 0, 'the test did not manage to put a card into a project');

  start.turn.phase = 'draw';
  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  assert.ok(kinds(events).includes('worldDrawn'), 'the screen was never told that the world changed');
  assert.strictEqual(
    events.filter((e) => e.type === 'projectReset').length,
    before.filter(Boolean).length,
    'every project that was on the board should have been swept away',
  );
  for (const [index, projectId] of before.entries()) {
    if (!projectId) continue;
    assert.notStrictEqual(state.slots[index].projectId, projectId, `the project in place ${index + 1} was not replaced`);
    assert.deepStrictEqual(state.slots[index].cards, [], `the new project in place ${index + 1} kept the old cards`);
  }
  for (const cardId of placed) {
    assert.ok(
      state.decks[data.deckOf[cardId]].discard.includes(cardId),
      `${cardId} was swept off the board and never reached a discard pile`,
    );
  }
  assert.strictEqual(state.turn.committedSlot, null, 'the turn still thinks it is about a project that is gone');
  assert.strictEqual(state.turn.seat, 0, 'somebody else took over the turn');
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew it should draw again');
});

test('COVID sits out everyone holding a social card and nobody else', () => {
  const start = stacked(fresh('covid'), 'research', 'covid');
  const holdsSocial = start.players.map((player) => player.hand.some((id) => data.deckOf[id] === 'social'));
  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  state.players.forEach((player, seat) => {
    assert.strictEqual(
      player.skipNextTurn === true,
      holdsSocial[seat],
      holdsSocial[seat]
        ? `${player.name} was holding a social card and was not made to sit out`
        : `${player.name} was holding no social card and was made to sit out anyway`,
    );
  });
  assert.strictEqual(
    events.filter((e) => e.type === 'skipQueued').length,
    holdsSocial.filter(Boolean).length,
    'the screen was told about the wrong number of players sitting out',
  );
  assert.ok(kinds(events).includes('worldResolved'), 'COVID never closed');
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew COVID should draw again');
});

test('a project swept away by AI Advances loses no cards from the game', () => {
  let start = stacked(fresh('ai-advances-count'), 'research', 'ai-advances');
  start = holding(working(start, 0), 0, 'class-12', 'class-01');
  start = applyAction(start, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data).state;
  start.turn.phase = 'draw';

  // Compare the table with itself before and after. holding() hands a seat an
  // exact hand and drops whatever it was holding, so this game no longer has
  // one of every card in it, and the invariant that matters here is that the
  // sweep neither loses nor copies anything.
  const everywhere = (state) => {
    const bag = [];
    for (const deck of DECKS) bag.push(...state.decks[deck].draw, ...state.decks[deck].discard);
    for (const player of state.players) bag.push(...player.hand);
    for (const slot of state.slots) bag.push(...slot.cards.map((entry) => entry.cardId));
    return bag.filter((id) => !data.changingWorldById[id]).sort();
  };

  const before = everywhere(start);
  const { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);
  const after = everywhere(state);

  assert.deepStrictEqual(
    after, before,
    'the board was swept and the experience cards in the game are not the same ones',
  );
});

test('Greek Life hands every drawn card to the player it was promised to', () => {
  const start = stacked(fresh('greek'), 'research', 'greek-life');
  const held = start.players.map((player) => player.hand.length);
  let { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  assert.strictEqual(state.turn.pending?.kind, 'drawAndGive', 'Greek Life did not ask anybody anything');
  assert.deepStrictEqual(state.turn.pending.waiting, [0, 1, 2, 3], 'every player should be drawing one');
  // Nobody is holding their drawn card yet: it waits until they say where it goes.
  state.players.forEach((player, seat) => {
    assert.strictEqual(player.hand.length, held[seat], `${player.name} is already holding the card they have to give away`);
  });
  assert.throws(
    () => applyAction(state, { type: 'worldChoice', seat: 0, toSeat: 0 }, data),
    /somebody else/,
    'a player was allowed to give the card to themselves',
  );

  // Everyone gives theirs to the player on their left.
  for (const seat of [0, 1, 2, 3]) {
    const to = (seat + 1) % 4;
    state = applyAction(state, { type: 'worldChoice', seat, toSeat: to }, data).state;
  }
  assert.strictEqual(state.turn.pending, null, 'Greek Life never closed');
  state.players.forEach((player, seat) => {
    assert.strictEqual(
      player.hand.length, held[seat] + 1,
      `${player.name} should have been given exactly one card and holds ${player.hand.length - held[seat]} more`,
    );
    assert.strictEqual(data.deckOf[player.hand[player.hand.length - 1]], 'social', `${player.name} was given the wrong kind of card`);
  });
  assert.strictEqual(state.turn.seat, 0, 'somebody else took over the turn');
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew Greek Life should draw again');
});

test('a player only ever sees their own card during Greek Life', () => {
  const start = stacked(fresh('greek-secret'), 'research', 'greek-life');
  const { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);
  for (const seat of [0, 1, 2, 3]) {
    const seen = viewFor(state, seat).turn.pending.drawn;
    assert.deepStrictEqual(
      Object.keys(seen).map(Number), [seat],
      `the view handed to ${state.players[seat].name} carries somebody else's card`,
    );
  }
});

test('Patent Acquired sends the chosen project and the one across from it back to the start', () => {
  let start = stacked(fresh('patent'), 'research', 'patent-acquired');
  start = holding(working(start, 0), 0, 'class-12', 'class-01');
  start = applyAction(start, { type: 'commit', seat: 0, slot: 0, cardIds: ['class-12'] }, data).state;
  const placed = start.slots[0].cards.map((entry) => entry.cardId);
  start.turn.phase = 'draw';

  let { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);
  assert.strictEqual(state.turn.pending?.kind, 'resetChosenProject', 'Patent Acquired did not ask anybody anything');
  assert.deepStrictEqual(state.turn.pending.waiting, [0], 'only the player who drew it should be choosing');
  assert.throws(
    () => applyAction(state, { type: 'worldChoice', seat: 0, slot: 99 }, data),
    /one of the projects on the table/,
    'a project that is not on the table was accepted',
  );

  const before = state.slots.map((slot) => slot.projectId);
  state = applyAction(state, { type: 'worldChoice', seat: 0, slot: 0 }, data).state;

  const diagonal = 2;
  for (const index of [0, diagonal]) {
    assert.notStrictEqual(state.slots[index].projectId, before[index], `the project in place ${index + 1} was not sent back`);
    assert.deepStrictEqual(state.slots[index].cards, [], `the new project in place ${index + 1} kept the old cards`);
  }
  for (const index of [1, 3]) {
    assert.strictEqual(state.slots[index].projectId, before[index], `the project in place ${index + 1} should have been left alone`);
  }
  for (const cardId of placed) {
    assert.ok(
      state.decks[data.deckOf[cardId]].discard.includes(cardId),
      `${cardId} was swept off the board and never reached a discard pile`,
    );
  }
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew Patent Acquired should draw again');
});

test('a deck is not out of cards just because a Changing World card is sitting in it', () => {
  // Drawing a plain card walks past any Changing World card it meets. Those
  // used to go back on the end of the draw pile, which meant the pile never
  // reached empty, and the discards are only shuffled back in when it is
  // empty. So a deck holding a Changing World card and a pile of discards
  // said it had nothing left. Campus Festival is the way in, because that is
  // a plain draw for everybody rather than a draw of whatever is on top.
  let state = stacked(fresh('reshuffle-past-a-world-card'), 'research', 'campus-festival');
  const stuck = data.changingWorld.filter((card) => card.deck === 'social').map((card) => card.id);
  assert.ok(stuck.length > 0, 'no Changing World card lives in the social deck, so this tests nothing');

  const realSocial = data.decks.social.cards.slice(0, 8).map((card) => card.id);
  state = structuredClone(state);
  state.decks.social.draw = [...stuck];        // nothing but Changing World cards
  state.decks.social.discard = [...realSocial];
  state.players.forEach((player) => { player.hand = []; });
  assert.strictEqual(state.rules.reshuffleDiscards, true, 'this test is about the reshuffle');

  state.turn.seat = 0;
  state.turn.phase = 'draw';
  const { state: after, events } = applyAction(state, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  const dealt = events.filter((event) => event.type === 'cardDrawn' && event.fromWorld);
  assert.ok(
    dealt.length > 0,
    'the social deck had eight cards in its discard pile and the festival handed out nothing',
  );
  for (const event of dealt) {
    assert.ok(
      realSocial.includes(event.cardId),
      `the festival dealt ${event.cardId}, which was not one of the cards in the discard pile`,
    );
  }
  for (const id of stuck) {
    assert.ok(
      after.decks.social.draw.includes(id) || after.decks.social.discard.includes(id),
      `the Changing World card ${id} was walked past and then lost`,
    );
  }
});

test('every Changing World card names the deck it is shuffled into', () => {
  // A printed card has one back and so lives in one deck for good. A card
  // with no deck named would be put somewhere at random every game, which
  // cannot be printed, so this catches the omission before anybody plays it.
  for (const card of data.changingWorld) {
    assert.ok(
      DECKS.includes(card.deck),
      `${card.title} says its deck is ${JSON.stringify(card.deck)}, which is not one of ${DECKS.join(', ')}`,
    );
  }
});

test('a Changing World card is dealt into the deck it names, every game', () => {
  for (let i = 0; i < 25; i += 1) {
    const state = fresh(`fixed-decks-${i}`);
    for (const card of data.changingWorld) {
      const found = DECKS.filter((deck) => state.decks[deck].draw.includes(card.id));
      assert.deepStrictEqual(
        found, [card.deck],
        `on seed "fixed-decks-${i}" ${card.title} should be in the ${card.deck} deck and was in ${found.join(', ') || 'none'}`,
      );
    }
  }
});

/* ------------------------------------------- the cards that stay on the table */

/** A game with that standing card already down, and seat 0 in its work step. */
function withStanding(seed, cardId) {
  let state = stacked(fresh(seed), 'research', cardId);
  state.turn.seat = 0;
  state.turn.phase = 'draw';
  state = applyAction(state, { type: 'drawCard', seat: 0, deck: 'research' }, data).state;
  return state;
}

const subjectsOf = (deck, title) => data.decks[deck].cards.filter((c) => c.title === title).map((c) => c.id);

test('a standing Changing World card goes on the table instead of settling', () => {
  const start = stacked(fresh('standing-opens'), 'research', 'specialization');
  const { state, events } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'research' }, data);

  assert.strictEqual(state.turn.pending, null, 'it asked something instead of just going down');
  assert.strictEqual(state.standing.length, 1, 'the card is not on the table');
  assert.strictEqual(state.standing[0].cardId, 'specialization');
  assert.deepStrictEqual(state.standing[0].cards, [], 'it came down with cards already on it');
  assert.ok(kinds(events).includes('standingOpened'), 'the screen was never told it went down');
  assert.strictEqual(state.turn.seat, 0, 'somebody else took over the turn');
  assert.strictEqual(state.turn.phase, 'draw', 'the player who drew it should draw again');
});

test('only cards of the right kind go on a standing card', () => {
  let state = withStanding('standing-kind', 'phd-defense');
  state = working(state, 0);
  const social = data.decks.social.cards[0].id;
  const research = data.decks.research.cards.filter((c) => c.effect === undefined).slice(0, 4).map((c) => c.id);
  state = holding(state, 0, social, ...research);

  assert.throws(
    () => applyAction(state, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [social] }, data),
    /only research cards go on that one/,
    'a social card was allowed onto PhD Defense',
  );
  const after = applyAction(state, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [research[0]] }, data).state;
  assert.strictEqual(after.standing[0].cards.length, 1, 'the research card did not go on');
  assert.ok(!after.players[0].hand.includes(research[0]), 'the card is still in hand as well');
  assert.strictEqual(after.turn.pending, null, 'one of three finished the set');
});

test('Specialization wants two of the same subject, not two class cards', () => {
  let state = withStanding('standing-matching', 'specialization');
  state = working(state, 0);
  const arts = subjectsOf('class', 'Arts');
  const engineering = subjectsOf('class', 'Engineering');
  assert.ok(arts.length >= 2 && engineering.length >= 1, 'the class deck changed shape');

  // one Arts and one Engineering is two class cards and no match
  let mixed = holding(state, 0, arts[0], engineering[0], data.decks.social.cards[0].id);
  mixed = applyAction(mixed, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [arts[0], engineering[0]] }, data).state;
  assert.strictEqual(mixed.turn.pending, null, 'two different subjects completed it');
  assert.strictEqual(mixed.standing.length, 1, 'the card left the table without being completed');

  // two Arts is a match
  let same = holding(state, 0, arts[0], arts[1], data.decks.social.cards[0].id);
  same = applyAction(same, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [arts[0], arts[1]] }, data).state;
  assert.strictEqual(same.turn.pending?.kind, 'standingFinish', 'two of one subject did not complete it');
  assert.deepStrictEqual(same.turn.pending.waiting, [0], 'somebody else was asked to choose');
});

test('completing a standing card finishes a project and gives that player the star alone', () => {
  // Under the shared credit rule, so that "take all the credit" is seen to
  // beat the rule rather than just agreeing with it.
  let state = withStanding('standing-finish', 'specialization');
  state.rules.creditForProject = 'both';
  state = working(state, 0);
  const arts = subjectsOf('class', 'Arts');
  state = holding(state, 0, arts[0], arts[1], data.decks.social.cards[0].id);

  const target = slotsForSeat(0, 4).find((i) => state.slots[i]?.projectId);
  const projectId = state.slots[target].projectId;
  const before = state.players.map((p) => p.stars);

  let mid = applyAction(state, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [arts[0], arts[1]] }, data).state;
  assert.deepStrictEqual(mid.turn.pending.options.sort(), slotsForSeat(0, 4).filter((i) => mid.slots[i]?.projectId).sort());

  const { state: after, events } = applyAction(mid, { type: 'worldChoice', seat: 0, slot: target }, data);

  assert.deepStrictEqual(
    after.players.map((p) => p.stars), [before[0] + 1, before[1], before[2], before[3]],
    'the star did not go to that player alone',
  );
  const finished = events.find((e) => e.type === 'projectFinished');
  assert.deepStrictEqual(finished.takers, [0], 'the finished project named the wrong taker');
  assert.notStrictEqual(after.slots[target].projectId, projectId, 'the project was not finished');
  assert.strictEqual(after.standing.length, 0, 'the card is still on the table after being used');
  for (const id of [arts[0], arts[1]]) {
    assert.ok(after.decks.class.discard.includes(id), `${id} was put on the card and never reached a discard pile`);
  }
  assert.strictEqual(after.turn.committedSlot, -1, 'the turn should be closed for building after a finish');
});

test('a standing card loses no cards from the game', () => {
  let state = withStanding('standing-count', 'specialization');
  state = working(state, 0);
  const arts = subjectsOf('class', 'Arts');
  state = holding(state, 0, arts[0], arts[1], data.decks.social.cards[0].id);
  const everywhere = (st) => {
    const bag = [];
    for (const deck of DECKS) bag.push(...st.decks[deck].draw, ...st.decks[deck].discard);
    for (const player of st.players) bag.push(...player.hand);
    for (const slot of st.slots) bag.push(...slot.cards.map((e) => e.cardId));
    for (const stand of st.standing) bag.push(...stand.cards.map((e) => e.cardId));
    return bag.filter((id) => !data.changingWorldById[id]).sort();
  };
  const before = everywhere(state);
  let after = applyAction(state, { type: 'placeOnStanding', seat: 0, standing: 0, cardIds: [arts[0], arts[1]] }, data).state;
  const target = after.turn.pending.options[0];
  after = applyAction(after, { type: 'worldChoice', seat: 0, slot: target }, data).state;
  assert.deepStrictEqual(everywhere(after), before, 'cards went missing through the standing card');
});

/* ------------------------------------------------------- Winner's Dilemma */

/** The seat holding Winner's Dilemma, at the work step, with two other cards. */
function holdingTheDilemma(seed) {
  const start = working(fresh(seed), 0);
  return holding(start, 0, 'winners-dilemma', 'class-01', 'social-01');
}

test("Winner's Dilemma goes into your hand instead of happening to the table", () => {
  const start = stacked(fresh('dilemma-draw'), 'class', 'winners-dilemma');
  const { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'class' }, data);

  assert.ok(state.players[0].hand.includes('winners-dilemma'), 'the card should be in the hand of whoever drew it');
  assert.strictEqual(state.turn.phase, 'work', `the turn went to the ${state.turn.phase} step: this card is the draw, not a free one`);
  assert.strictEqual(state.turn.pending, null, 'nothing should be waiting on an answer');
  assert.strictEqual(state.over, false, 'drawing it must not end anything by itself');
});

test("nobody else is told that Winner's Dilemma has been drawn", () => {
  const start = stacked(fresh('dilemma-quiet'), 'class', 'winners-dilemma');
  const { state } = applyAction(start, { type: 'drawCard', seat: 0, deck: 'class' }, data);

  const mine = viewFor(state, 0);
  const theirs = viewFor(state, 2);
  assert.ok(
    mine.log.some((line) => line.text.includes("Winner's Dilemma")),
    'the player who drew it cannot see it in their own log',
  );
  assert.ok(
    !theirs.log.some((line) => line.text.includes("Winner's Dilemma")),
    'the rest of the table was told who is holding it, and the card says the choice is private until it is played',
  );
  assert.ok(!theirs.players[0].hand.includes('winners-dilemma'), 'another seat can read the card out of that hand');
});

test("Winner's Dilemma ends the game on the spot and the player who played it wins", () => {
  const state = holdingTheDilemma('dilemma-play');
  const { state: after, events } = applyAction(
    state,
    { type: 'playWinningCard', seat: 0, cardId: 'winners-dilemma' },
    data,
  );

  assert.strictEqual(after.over, true, 'the game carried on after the card was played');
  assert.strictEqual(after.winner, 0, 'the player who played it did not win');
  assert.strictEqual(after.wonWith, 'winners-dilemma', 'the state does not record how the game was won');
  assert.strictEqual(after.turn.phase, 'over', `the turn is in the ${after.turn.phase} step after the game ended`);
  assert.ok(!after.players[0].hand.includes('winners-dilemma'), 'the card is still in the hand that played it');
  assert.strictEqual(after.players[0].stars, 0, 'the win came from the card, so no star should have been handed out');
  const over = events.find((event) => event.type === 'gameOver');
  assert.strictEqual(over?.wonWith, 'winners-dilemma', 'the screen was never told the game was won with a card');
  assert.ok(
    after.log.some((line) => line.text.includes('using AI')),
    'the log should say plainly how that game was won',
  );
});

test("Winner's Dilemma can be played before the draw as well as after it", () => {
  const start = holding(fresh('dilemma-early'), 0, 'winners-dilemma', 'class-01');
  assert.strictEqual(start.turn.phase, 'draw', 'this test wants a seat that has not drawn yet');
  const { state } = applyAction(start, { type: 'playWinningCard', seat: 0, cardId: 'winners-dilemma' }, data);
  assert.strictEqual(state.winner, 0, 'a player who has decided should not have to take a turn first');
});

test("only the player holding Winner's Dilemma, on their own turn, can play it", () => {
  const state = holdingTheDilemma('dilemma-guard');
  assert.throws(
    () => applyAction(state, { type: 'playWinningCard', seat: 2, cardId: 'winners-dilemma' }, data),
    /not your turn/i,
    'a player away from the turn played it',
  );
  const empty = holding(state, 0, 'class-01', 'social-01');
  assert.throws(
    () => applyAction(empty, { type: 'playWinningCard', seat: 0, cardId: 'winners-dilemma' }, data),
    /not in your hand/i,
    'a player who is not holding it played it anyway',
  );
  assert.throws(
    () => applyAction(state, { type: 'playWinningCard', seat: 0, cardId: 'class-01' }, data),
    /win/i,
    'an ordinary card was accepted as the winning card',
  );
});

test("Winner's Dilemma cannot be put into a project or handed to anybody", () => {
  const state = holdingTheDilemma('dilemma-stuck');
  const slot = slotsForSeat(0, 4)[0];
  assert.throws(
    () => applyAction(state, { type: 'commit', seat: 0, slot, cardIds: ['winners-dilemma'] }, data),
    /does not go into a project/i,
    'the card was poured into a project like an ordinary one',
  );
  assert.ok(
    !legalActions(state, 0, data).some((a) => a.type === 'commit' && a.cardIds.includes('winners-dilemma')),
    'the list of legal moves offers it as a card to play into a project',
  );

  // Career Fair, with the card in hand. It must not be on the list of things
  // that can be handed over, and the engine must refuse it if asked.
  const fair = stacked(fresh('dilemma-trade'), 'research', 'trade-day');
  let now = holding(fair, 0, 'winners-dilemma', 'class-01');
  now = applyAction(now, { type: 'drawCard', seat: 0, deck: 'research' }, data).state;
  assert.ok(
    !legalActions(now, 0, data).some((a) => a.cardId === 'winners-dilemma'),
    'Career Fair offered a held Changing World card as something to trade away',
  );
  assert.throws(
    () => applyAction(now, { type: 'worldChoice', seat: 0, cardId: 'winners-dilemma' }, data),
    /cannot hand over|not a card you can hand over/i,
    'a player was allowed to trade away the card they are supposed to be sitting on',
  );
});

test("AI Homework cannot take Winner's Dilemma out of a hand", () => {
  const start = stacked(fresh('dilemma-homework'), 'class', 'ai-boom');
  let now = holding(start, 0, 'winners-dilemma');
  now = applyAction(now, { type: 'drawCard', seat: 0, deck: 'class' }, data).state;
  assert.ok(
    !legalActions(now, 0, data).some((a) => a.cardId === 'winners-dilemma'),
    'a card that makes everybody discard a class card was allowed to reach for this one',
  );
});
