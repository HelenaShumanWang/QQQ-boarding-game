/**
 * The checks on the data files.
 *
 * The team edits data/*.json between playtests, so these files are the part of
 * the game most likely to pick up a typo. buildData is the gate: it has to
 * accept the real files as they stand today, and when something is wrong it has
 * to say what and where, not deal a broken deck and let the game go strange
 * three turns later.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildData } from '../shared/engine/data.js';
import { DATA_DIR } from '../shared/engine/load-node.js';
import { DECKS, STATS } from '../shared/engine/game.js';

/** A fresh copy of the four real files, so one test's damage never reaches the next. */
function rawFiles() {
  const read = (name) => JSON.parse(readFileSync(join(DATA_DIR, `${name}.json`), 'utf8'));
  return {
    experience: read('experience-cards'),
    projects: read('project-cards'),
    world: read('changing-world-cards'),
    settings: read('settings'),
  };
}

/**
 * Break one thing and check the complaint names it.
 * @param {(raw: ReturnType<typeof rawFiles>) => void} breakIt
 * @param {string} snippet words the message has to contain
 * @param {string} why what the reader was supposed to learn from the message
 */
function refusedBecause(breakIt, snippet, why) {
  const raw = rawFiles();
  breakIt(raw);
  let message = null;
  try {
    buildData(raw);
  } catch (err) {
    message = err.message;
  }
  assert.notStrictEqual(message, null, `the data files were accepted even though ${why}`);
  assert.ok(
    message.includes(snippet),
    `the data files were refused, which is right, but the message did not mention "${snippet}" so nobody can tell ${why}. The message was: ${message}`,
  );
}

test('the real data files are accepted as they stand', () => {
  const raw = rawFiles();
  const data = buildData(raw);

  assert.deepStrictEqual(
    Object.keys(data.decks).sort(),
    [...DECKS].sort(),
    'buildData came back without one of the three experience decks',
  );
  for (const deck of DECKS) {
    const written = raw.experience.decks[deck].cards.length;
    assert.strictEqual(
      data.decks[deck].cards.length,
      written,
      `the ${deck} deck holds ${data.decks[deck].cards.length} cards but the file lists ${written}`,
    );
  }
  assert.strictEqual(
    data.projects.length,
    raw.projects.cards.length,
    'the project deck came back a different size from the file',
  );
  assert.strictEqual(
    data.changingWorld.length,
    raw.world.cards.length,
    'the Changing World deck came back a different size from the file',
  );
});

test('every card can be looked up by its id, and knows which deck it came from', () => {
  const data = buildData(rawFiles());
  for (const deck of DECKS) {
    for (const card of data.decks[deck].cards) {
      assert.strictEqual(data.cardById[card.id], card, `${card.id} cannot be looked up by its own id`);
      assert.strictEqual(data.deckOf[card.id], deck, `${card.id} thinks it belongs to the ${data.deckOf[card.id]} deck`);
      assert.strictEqual(data.anyById[card.id], card, `${card.id} is missing from the everything table the screen reads`);
    }
  }
  for (const card of data.changingWorld) {
    assert.strictEqual(data.changingWorldById[card.id], card, `the Changing World card ${card.id} cannot be looked up by id`);
    assert.strictEqual(data.anyById[card.id], card, `the Changing World card ${card.id} is missing from the everything table`);
  }
  for (const project of data.projects) {
    assert.strictEqual(data.projectById[project.id], project, `the project ${project.id} cannot be looked up by id`);
  }
});

test('every card has a drawing, and every drawing names a file that is there', () => {
  // A card added to data/ without a scene in tools/art ships with a blank
  // space where its picture should be, and nothing else complains about it.
  // This is the thing that catches that, for the printed sheet as well as
  // for the screen.
  const data = buildData(rawFiles());
  const manifest = JSON.parse(readFileSync(join(DATA_DIR, '..', 'client', 'art', 'manifest.json'), 'utf8'));
  const drawings = manifest.drawings ?? {};
  const wanted = [
    ...DECKS.flatMap((deck) => data.decks[deck].cards.map((card) => card.id)),
    ...data.changingWorld.map((card) => card.id),
    ...data.projects.map((project) => project.id),
  ];
  for (const id of wanted) {
    const name = drawings[id];
    assert.ok(name, `${id} has no drawing. Add a scene for it in tools/art and run node tools/make-card-art.js`);
    assert.ok(
      existsSync(join(DATA_DIR, '..', 'client', 'art', 'cards', `${name}.svg`)),
      `${id} points at the drawing ${name}, and there is no such file`,
    );
  }
});

test('every project in the file asks for a whole number in all three stats', () => {
  const data = buildData(rawFiles());
  for (const project of data.projects) {
    for (const stat of STATS) {
      assert.ok(
        Number.isInteger(project[stat]) && project[stat] >= 0,
        `the project ${project.id} asks for ${project[stat]} ${stat.toUpperCase()}, which is not a whole number of zero or more`,
      );
    }
  }
});

test('two cards sharing an id are refused by name', () => {
  refusedBecause(
    (raw) => {
      raw.experience.decks.class.cards[1].id = raw.experience.decks.class.cards[0].id;
    },
    'two cards share the id',
    'two class cards were given the same id, so one of them could never be looked up',
  );
});

test('two projects sharing an id are refused by name', () => {
  refusedBecause(
    (raw) => {
      raw.projects.cards[1].id = raw.projects.cards[0].id;
    },
    'two projects share the id',
    'two project cards were given the same id',
  );
});

test('a negative stat is refused, and the message names the card and the stat', () => {
  refusedBecause(
    (raw) => {
      raw.experience.decks.social.cards[0].eq = -2;
    },
    'has a eq of -2',
    'a social card was given an EQ of minus two',
  );
});

test('a stat that is not a whole number is refused', () => {
  refusedBecause(
    (raw) => {
      raw.experience.decks.class.cards[0].iq = 1.5;
    },
    'has a iq of 1.5',
    'a class card was given half a point of IQ',
  );
});

test('an effect the engine does not know is refused, and the message lists the ones it does know', () => {
  refusedBecause(
    (raw) => {
      raw.experience.decks.research.cards[0].effect = { kind: 'summonTheDean' };
    },
    'which the engine does not know',
    'a card was given an effect the engine has no code for, so it would have done nothing at the table',
  );
  refusedBecause(
    (raw) => {
      raw.experience.decks.research.cards[0].effect = { kind: 'summonTheDean' };
    },
    'skipNextTurn',
    'the message should list the effects that do work, so the writer can pick one',
  );
});

test('a card pointing at a deck that does not exist is refused', () => {
  refusedBecause(
    (raw) => {
      const card = raw.experience.decks.research.cards.find((c) => c.effect?.deck);
      card.effect.deck = 'gym';
    },
    'points at a deck called gym',
    'a card asked the player to discard a gym card, and there is no gym deck',
  );
});

test('a default project size that does not exist is refused by name', () => {
  refusedBecause(
    (raw) => {
      raw.settings.defaultProjectSize = 'enormous';
    },
    'enormous',
    'the settings file named a project size that is not in the list of sizes',
  );
});

test('a missing experience deck is refused by name', () => {
  refusedBecause(
    (raw) => {
      delete raw.experience.decks.social;
    },
    'missing the social deck',
    'the social deck was taken out of the file',
  );
});

test('a Changing World card with no effect is refused', () => {
  refusedBecause(
    (raw) => {
      delete raw.world.cards[0].effect;
    },
    'has no effect',
    'a Changing World card was left with words but nothing to do',
  );
});

test('a Changing World card reusing an experience card id is refused', () => {
  refusedBecause(
    (raw) => {
      raw.world.cards[0].id = raw.experience.decks.class.cards[0].id;
    },
    'used by both an experience card and a Changing World card',
    'a Changing World card took the id of a class card, so a draw could mean either one',
  );
});

test('a silly starsToWin is refused', () => {
  refusedBecause(
    (raw) => {
      raw.settings.starsToWin = 0;
    },
    'starsToWin',
    'the game was set to be won with no stars at all',
  );
});

test('a starting hand naming a deck that does not exist is refused', () => {
  refusedBecause(
    (raw) => {
      raw.settings.startingHand = ['class', 'nap'];
    },
    'startingHand names a deck called nap',
    'the opening deal was told to hand out a nap card',
  );
});

test('a card with no title is refused', () => {
  refusedBecause(
    (raw) => {
      delete raw.experience.decks.class.cards[0].title;
    },
    'has no title',
    'a class card was left without the words printed on it',
  );
});
