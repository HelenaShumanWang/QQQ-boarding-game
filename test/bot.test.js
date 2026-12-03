/**
 * The bot.
 *
 * The bot fills an empty seat online and it is the player the balance
 * simulator uses, so two things have to hold. It must never hand the engine
 * something the engine will refuse, because online that would wedge a room
 * with three real people in it. And it must play well enough that the numbers
 * the team reads out of a simulation mean something: finish a project when it
 * can, and keep feeding one project rather than stranding cards in two.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { loadData } from '../shared/engine/load-node.js';
import { DECKS, applyAction, createGame, legalActions, slotsForSeat } from '../shared/engine/game.js';
import { botAction, deckAverages } from '../shared/engine/bot.js';

const data = loadData();
const averages = deckAverages(data);

function fourPlayers() {
  return [0, 1, 2, 3].map((seat) => ({ id: `p${seat}`, name: `Bot ${seat + 1}` }));
}

function fresh(seed, settings = undefined) {
  return createGame({ data, seed, players: fourPlayers(), settings });
}

/**
 * Whose answer the game is waiting for. A Changing World card asks the whole
 * table, so the seat to move is not always the seat taking the turn.
 */
function seatToMove(state) {
  const pending = state.turn.pending;
  if (pending && Array.isArray(pending.waiting) && pending.waiting.length > 0) return pending.waiting[0];
  return state.turn.seat;
}

/** A short label for the question the bot is being asked, for the failure message. */
function stepName(state) {
  const pending = state.turn.pending;
  return pending ? pending.kind : state.turn.phase;
}

/**
 * Play one game out with a bot in every seat.
 * @param {string} seed
 * @param {object} [settings]
 * @param {(state: object, seat: number, action: object) => void} [watch] called before each action
 */
function playOut(seed, settings, watch) {
  let state = fresh(seed, settings);
  const steps = [];
  for (let step = 0; step < 4000 && !state.over; step += 1) {
    const seat = seatToMove(state);
    const where = stepName(state);
    const action = botAction(state, seat, data, { averages });
    assert.ok(
      action,
      `in game "${seed}" the bot in seat ${seat + 1} had nothing to say at the ${where} step, so the table would sit there for ever`,
    );
    if (watch) watch(state, seat, action);
    steps.push({ seat, where, action });
    try {
      state = applyAction(state, action, data).state;
    } catch (err) {
      assert.fail(
        `in game "${seed}" the bot in seat ${seat + 1} tried ${JSON.stringify(action)} at the ${where} step and the engine refused it: ${err.message}`,
      );
    }
  }
  return { state, steps };
}

/** Every step a bot has to be able to answer. */
const EVERY_STEP = ['draw', 'work', 'discardFromHand', 'everyoneDiscards',
  'tradeAcross', 'drawAndGive', 'resetChosenProject'];

test('the bot offers something the engine will accept at every step of the turn', () => {
  // Hunt for games rather than naming three. Which Changing World card a seed
  // turns up depends on how the decks are dealt, so a fixed handful stopped
  // covering everyoneDiscards the moment the cards were given fixed decks,
  // and the test went red for a reason that had nothing to do with the bot.
  const seen = new Set();
  let games = 0;
  for (let i = 0; i < 40 && EVERY_STEP.some((step) => !seen.has(step)); i += 1) {
    for (const settings of [undefined, { defaultProjectSize: 'short' }]) {
      const { steps } = playOut(`bot-hunt-${i}`, settings);
      for (const step of steps) seen.add(step.where);
      games += 1;
    }
  }

  // If the bot never meets one of these, the walk above proved nothing about it.
  for (const step of EVERY_STEP) {
    assert.ok(
      seen.has(step),
      `${games} games never reached the ${step} step, so nothing here says the bot can answer it. The steps played were: ${[...seen].join(', ')}`,
    );
  }
});

test('where every choice is a single card, the bot picks one the rules offer', () => {
  const checked = { draw: 0, world: 0 };
  const look = (state, seat, action) => {
    const pending = state.turn.pending;
    const inDrawStep = !pending && state.turn.phase === 'draw';
    if (!pending && !inDrawStep) return;        // the work step allows several cards at once

    const offered = legalActions(state, seat, data);
    const match = offered.some((option) => JSON.stringify(option) === JSON.stringify(action));
    assert.ok(
      match,
      `at the ${stepName(state)} step the bot in seat ${seat + 1} chose ${JSON.stringify(action)}, which is not one of the ${offered.length} moves the rules offer`,
    );
    if (inDrawStep) checked.draw += 1; else checked.world += 1;
  };

  // Again, play games until one asks a Changing World question rather than
  // trusting a single seed to keep doing it.
  for (let i = 0; i < 40 && checked.world === 0; i += 1) {
    playOut(`bot-legal-${i}`, { defaultProjectSize: 'short' }, look);
  }

  assert.ok(checked.draw > 0, 'the bot never reached a draw step, so nothing was checked');
  assert.ok(checked.world > 0, 'the bot never reached a Changing World question, so nothing was checked');
});

test('four bots play a whole game through to the end without anything throwing', () => {
  for (const seed of ['table-1', 'table-2', 'table-3']) {
    for (const settings of [
      undefined,
      { defaultProjectSize: 'short' },
      { creditForProject: 'both' },
      { defaultProjectSize: 'short', keepOneCard: false },
    ]) {
      const label = settings ? `a game on ${JSON.stringify(settings)}` : "a game on Kate's numbers";
      const { state, steps } = playOut(seed, settings);

      assert.strictEqual(state.over, true, `${label} on seed "${seed}" was still going after ${steps.length} moves`);
      assert.strictEqual(state.turn.phase, 'over', `${label} on seed "${seed}" ended but the turn is still in the ${state.turn.phase} step`);

      const stars = state.players.reduce((total, player) => total + player.stars, 0);
      // One star per project when only the finisher is credited, two when
      // both neighbours are. Either way every finished project hands out
      // exactly as many stars as its rule says and not one more.
      const perProject = state.rules.creditForProject === 'finisher' ? 1 : 2;
      assert.strictEqual(
        stars,
        state.finished.length * perProject,
        `${label} on seed "${seed}" finished ${state.finished.length} projects, which is worth ${state.finished.length * perProject} stars, and handed out ${stars}`,
      );
      for (const project of state.finished) {
        assert.strictEqual(
          project.partners.length,
          2,
          `a finished project in ${label} on seed "${seed}" was credited to ${project.partners.length} players instead of the two who share it`,
        );
      }
    }
  }
});

test('no card goes missing over a whole game', () => {
  const everyCard = DECKS.flatMap((deck) => data.decks[deck].cards.map((card) => card.id)).sort();

  const { state, steps } = playOut('no-loss', { defaultProjectSize: 'short' });
  const bag = [];
  for (const deck of DECKS) bag.push(...state.decks[deck].draw, ...state.decks[deck].discard);
  for (const player of state.players) bag.push(...player.hand);
  for (const slot of state.slots) bag.push(...slot.cards.map((entry) => entry.cardId));

  const experience = bag.filter((id) => !data.changingWorldById[id]).sort();
  assert.strictEqual(
    experience.length,
    everyCard.length,
    `after ${steps.length} moves there are ${experience.length} experience cards on the table and there should be ${everyCard.length}`,
  );
  assert.deepStrictEqual(experience, everyCard, 'a card was lost, copied or invented somewhere in the game');

  const worldAccountedFor = bag.filter((id) => data.changingWorldById[id]).length + (state.worldPlayed ?? []).length;
  assert.strictEqual(
    worldAccountedFor,
    data.changingWorld.length,
    `${data.changingWorld.length} Changing World cards were shuffled in and ${worldAccountedFor} can be found at the end`,
  );
});

test('the bot finishes a project when it is holding the cards to do it', () => {
  const state = structuredClone(fresh('bot-finisher'));
  state.turn.phase = 'work';
  state.turn.committedSlot = null;
  // This one is about the bot seeing the finish, not about who is credited
  // for it, so it runs on the rule it was written for.
  state.rules.creditForProject = 'both';
  // Three IQ and two FQ, then two EQ and one FQ, which is exactly the project.
  state.players[0].hand = ['class-12', 'social-01', 'research-01'];
  state.slots[0].need = { iq: 3, eq: 2, fq: 3 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };
  state.slots[3].need = { iq: 9, eq: 9, fq: 9 };
  state.slots[3].have = { iq: 0, eq: 0, fq: 0 };

  const action = botAction(state, 0, data, { averages });
  assert.strictEqual(action.type, 'commit', `the bot could finish a project this turn and chose to ${action.type} instead`);
  assert.strictEqual(action.slot, 0, `the bot put its cards into the project in place ${action.slot + 1} rather than the one it could finish`);

  const after = applyAction(state, action, data);
  assert.deepStrictEqual(
    after.state.players.map((player) => player.stars),
    [1, 1, 0, 0],
    'the bot played cards into the project it could finish and the project did not finish',
  );
  assert.ok(
    !action.cardIds.includes('research-01'),
    'the bot spent a card worth nothing on the project, which throws away a card for no gain',
  );
});

test('the bot keeps feeding one project instead of spreading cards over both', () => {
  const state = structuredClone(fresh('bot-focus'));
  state.turn.phase = 'work';
  state.turn.committedSlot = null;
  // Six IQ, two EQ and three FQ between them, which is not enough to finish
  // either project. That matters: it means the bot is choosing where to build
  // rather than taking a star it could have had this turn.
  state.players[0].hand = ['class-12', 'social-01', 'class-03'];
  // The project on one side is well along. The other has not been started.
  state.slots[3].need = { iq: 9, eq: 6, fq: 8 };
  state.slots[3].have = { iq: 5, eq: 3, fq: 5 };
  state.slots[0].need = { iq: 9, eq: 6, fq: 8 };
  state.slots[0].have = { iq: 0, eq: 0, fq: 0 };

  const first = botAction(state, 0, data, { averages });
  assert.strictEqual(first.type, 'commit', `the bot held useful cards and chose to ${first.type}`);
  assert.strictEqual(
    first.slot,
    3,
    'the bot started a second project while the one beside it was most of the way done, which strands cards in both',
  );

  // Whatever else it does this turn, it must not open the other project.
  let now = applyAction(state, first, data).state;
  for (let step = 0; step < 6; step += 1) {
    const next = botAction(now, 0, data, { averages });
    if (next.type === 'endTurn') break;
    assert.strictEqual(
      next.slot,
      3,
      `partway through its turn the bot moved on to the project in place ${next.slot + 1}, and a turn only ever builds one project`,
    );
    now = applyAction(now, next, data).state;
  }

  const spread = now.slots[0].cards.filter((entry) => entry.seat === 0).length;
  assert.strictEqual(spread, 0, `the bot left ${spread} cards in the project it was not working on`);
});

test('the bot draws from the deck that feeds what its project is short of', () => {
  const wants = (missing, expected) => {
    const state = structuredClone(fresh('bot-deck'));
    state.players[0].hand = [];
    for (const index of slotsForSeat(0, 4)) {
      state.slots[index].need = { iq: 6, eq: 6, fq: 6 };
      state.slots[index].have = {
        iq: missing === 'iq' ? 0 : 6,
        eq: missing === 'eq' ? 0 : 6,
        fq: missing === 'fq' ? 0 : 6,
      };
    }
    const action = botAction(state, 0, data, { averages });
    assert.strictEqual(action.type, 'drawCard', `the bot had nothing in hand and chose to ${action.type} rather than draw`);
    assert.strictEqual(
      action.deck,
      expected,
      `the project is short of ${missing.toUpperCase()} only, and the bot went to the ${action.deck} deck instead of the ${expected} deck`,
    );
  };

  wants('eq', 'social');     // nearly all the EQ in the game is on social cards
  wants('iq', 'research');   // research carries the most IQ per card
});

test('when the world asks for a card, the bot gives up the one that helps least', () => {
  const state = structuredClone(fresh('bot-give-up'));
  state.turn.phase = 'world';
  state.turn.worldCardId = 'ai-boom';
  state.turn.pending = { kind: 'everyoneDiscards', deck: 'class', waiting: [0, 1, 2, 3], chosen: {} };
  // Three IQ and two FQ against one IQ. The project needs FQ, so the big card
  // is the one worth keeping.
  state.players[0].hand = ['class-12', 'class-01'];
  for (const index of slotsForSeat(0, 4)) {
    state.slots[index].need = { iq: 2, eq: 2, fq: 6 };
    state.slots[index].have = { iq: 2, eq: 0, fq: 0 };
  }

  const action = botAction(state, 0, data, { averages });
  assert.strictEqual(
    action.cardId,
    'class-01',
    'the project still needs FQ, so the bot should have given up the plain IQ card and kept the one carrying FQ',
  );
});

test('short games are usually won on three stars rather than running out of rounds', () => {
  const seeds = Array.from({ length: 12 }, (_, i) => `short-table-${i}`);
  const won = [];
  const ranOut = [];

  for (const seed of seeds) {
    const { state } = playOut(seed, { defaultProjectSize: 'short' });
    const best = Math.max(...state.players.map((player) => player.stars));
    if (best >= state.rules.starsToWin) won.push(`${seed} on round ${state.round}`);
    else ranOut.push(`${seed} stopped on round ${state.round} with ${best} stars`);
  }

  assert.ok(
    won.length >= 10,
    `the short game setting is meant to bring a game to a finish, and only ${won.length} of these ${seeds.length} tables got anybody to three stars. The ones that did not: ${ranOut.join('; ')}`,
  );
});
