/**
 * The seeded random number generator.
 *
 * Everything else in the engine leans on these four functions, so the things
 * worth pinning down here are the promises the rest of the code makes: a seed
 * replays a game exactly, a shuffle loses nothing, and a roll never lands
 * outside the range it was asked for.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { makeRng, next, nextInt, pick, shuffle } from '../shared/engine/rng.js';

/** A list long enough that two different shuffles of it are never the same by chance. */
function deck(size = 52) {
  return Array.from({ length: size }, (_, i) => `card-${i}`);
}

test('the same seed deals the same shuffle every time', () => {
  const first = shuffle(makeRng('lab-7'), deck());
  const second = shuffle(makeRng('lab-7'), deck());
  assert.deepStrictEqual(
    second,
    first,
    'two shuffles from the seed "lab-7" came out in different orders, so a game could not be replayed from its seed',
  );
});

test('a seed given as a number behaves the same as the same seed written out', () => {
  const asNumber = shuffle(makeRng(7), deck());
  const asText = shuffle(makeRng('7'), deck());
  assert.deepStrictEqual(
    asText,
    asNumber,
    'the seed 7 and the seed "7" produced different shuffles, so a seed read back from the log would replay a different game',
  );
});

test('different seeds deal different shuffles', () => {
  const seeds = ['lab-7', 'lab-8', 'quad', 'quad ', '1', '2'];
  const seen = new Map();
  for (const seed of seeds) {
    const order = shuffle(makeRng(seed), deck()).join(',');
    const twin = seen.get(order);
    assert.strictEqual(
      twin,
      undefined,
      `the seeds "${twin}" and "${seed}" dealt exactly the same order, so two rooms with different seeds would play the same game`,
    );
    seen.set(order, seed);
  }
});

test('a shuffle keeps every card exactly once', () => {
  const before = deck(40);
  const after = shuffle(makeRng('keeps-everything'), before.slice());
  assert.strictEqual(
    after.length,
    before.length,
    `the shuffle came back with ${after.length} cards instead of ${before.length}`,
  );
  assert.deepStrictEqual(
    after.slice().sort(),
    before.slice().sort(),
    'the shuffle lost, duplicated or invented a card',
  );
});

test('a shuffle works on the array it was handed and returns that same array', () => {
  const rng = makeRng('in-place');
  const items = deck(20);
  const returned = shuffle(rng, items);
  assert.strictEqual(
    returned,
    items,
    'shuffle returned a different array, so a caller holding the original would still see the old order',
  );
});

test('shuffling a list of one or none does not break', () => {
  const rng = makeRng('tiny');
  assert.deepStrictEqual(shuffle(rng, []), [], 'shuffling an empty draw pile should give an empty draw pile');
  assert.deepStrictEqual(shuffle(rng, ['only']), ['only'], 'shuffling one card should give that one card back');
});

test('nextInt stays inside the range over many draws', () => {
  const rng = makeRng('range');
  for (const max of [1, 2, 3, 6, 15, 52]) {
    for (let i = 0; i < 5000; i += 1) {
      const value = nextInt(rng, max);
      assert.ok(
        Number.isInteger(value) && value >= 0 && value < max,
        `nextInt was asked for a whole number under ${max} and answered ${value}, which would read past the end of a deck`,
      );
    }
  }
});

test('nextInt reaches every value in a small range', () => {
  const rng = makeRng('spread');
  const seen = new Set();
  for (let i = 0; i < 6000; i += 1) seen.add(nextInt(rng, 6));
  assert.strictEqual(
    seen.size,
    6,
    `over six thousand rolls of a six sided range only ${seen.size} of the six values ever came up, so the shuffle is lopsided`,
  );
});

test('next stays between zero and one', () => {
  const rng = makeRng('unit');
  for (let i = 0; i < 20000; i += 1) {
    const value = next(rng);
    assert.ok(
      value >= 0 && value < 1,
      `next answered ${value}, which is outside the range of zero up to but not including one`,
    );
  }
});

test('pick always returns something that was in the list', () => {
  const rng = makeRng('pick');
  const options = ['class', 'research', 'social'];
  const seen = new Set();
  for (let i = 0; i < 500; i += 1) {
    const chosen = pick(rng, options);
    assert.ok(options.includes(chosen), `pick returned ${chosen}, which was never in the list`);
    seen.add(chosen);
  }
  assert.strictEqual(seen.size, 3, 'pick never chose one of the three decks over five hundred tries');
});
