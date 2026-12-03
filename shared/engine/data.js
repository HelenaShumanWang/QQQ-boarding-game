/**
 * Reads the four files in `data/` and turns them into the lookup tables the
 * engine wants. It also checks them, because the whole point of keeping the
 * numbers in JSON is that the team edits them between playtests, and a typo
 * should say what is wrong rather than quietly deal a broken deck.
 */

import { DECKS, STATS } from './game.js';

/**
 * @param {object} raw
 * @param {object} raw.experience  contents of data/experience-cards.json
 * @param {object} raw.projects    contents of data/project-cards.json
 * @param {object} raw.world       contents of data/changing-world-cards.json
 * @param {object} raw.settings    contents of data/settings.json
 * @returns {GameData}
 */
export function buildData({ experience, projects, world, settings }) {
  /** @type {Record<string, any>} */
  const cardById = {};
  /** @type {Record<string, string>} */
  const deckOf = {};
  /** @type {Record<string, any>} */
  const decks = {};

  for (const deck of DECKS) {
    const source = experience.decks[deck];
    if (!source) throw new Error(`data/experience-cards.json is missing the ${deck} deck`);
    const cards = source.cards.map((card) => checkCard(card, deck));
    decks[deck] = { name: source.name, colour: source.colour, cards };
    for (const card of cards) {
      if (cardById[card.id]) throw new Error(`two cards share the id ${card.id}`);
      cardById[card.id] = card;
      deckOf[card.id] = deck;
    }
  }

  /** @type {Record<string, any>} */
  const projectById = {};
  for (const project of projects.cards) {
    checkProject(project);
    if (projectById[project.id]) throw new Error(`two projects share the id ${project.id}`);
    projectById[project.id] = project;
  }

  /** @type {Record<string, any>} */
  const changingWorldById = {};
  for (const card of world.cards) {
    if (!card.effect) throw new Error(`Changing World card ${card.id} has no effect`);
    changingWorldById[card.id] = card;
    if (cardById[card.id]) throw new Error(`${card.id} is used by both an experience card and a Changing World card`);
  }

  checkSettings(settings);

  return {
    decks,
    projects: projects.cards,
    changingWorld: world.cards,
    settings,
    cardById,
    projectById,
    changingWorldById,
    deckOf,
    /** Everything drawable, for the screen to look up by id without caring which kind it is. */
    anyById: { ...cardById, ...changingWorldById },
  };
}

function checkCard(card, deck) {
  if (!card.id) throw new Error(`a ${deck} card has no id`);
  if (!card.title) throw new Error(`${card.id} has no title`);
  for (const stat of STATS) {
    const value = card[stat];
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`${card.id} has a ${stat} of ${value}, which should be a whole number of zero or more`);
    }
  }
  if (card.effect) checkEffect(card.effect, card.id);
  return card;
}

function checkEffect(effect, id) {
  const known = ['skipNextTurn', 'discardFromHand', 'everyoneDiscards', 'everyoneDraws', 'tradeAcross'];
  if (!known.includes(effect.kind)) {
    throw new Error(`${id} has an effect of kind ${effect.kind}, which the engine does not know. Known kinds: ${known.join(', ')}`);
  }
  if ('deck' in effect && !DECKS.includes(effect.deck)) {
    throw new Error(`${id} points at a deck called ${effect.deck}`);
  }
}

function checkProject(project) {
  if (!project.id) throw new Error('a project card has no id');
  for (const stat of STATS) {
    if (!Number.isInteger(project[stat]) || project[stat] < 0) {
      throw new Error(`project ${project.id} has a ${stat} of ${project[stat]}`);
    }
  }
}

function checkSettings(settings) {
  if (!settings.projectSizes?.[settings.defaultProjectSize]) {
    throw new Error(`data/settings.json names ${settings.defaultProjectSize} as the default project size, but there is no size by that name`);
  }
  if (!Number.isInteger(settings.starsToWin) || settings.starsToWin < 1) {
    throw new Error('starsToWin should be a whole number of one or more');
  }
  for (const deck of settings.startingHand) {
    if (!DECKS.includes(deck)) throw new Error(`startingHand names a deck called ${deck}`);
  }
}

/**
 * Fetch the four files in a browser.
 * @param {string} [base]
 * @returns {Promise<GameData>}
 */
export async function loadDataFromWeb(base = '/data') {
  const grab = async (name) => {
    const res = await fetch(`${base}/${name}.json`);
    if (!res.ok) throw new Error(`could not read ${name}.json (${res.status})`);
    return res.json();
  };
  const [experience, projects, world, settings] = await Promise.all([
    grab('experience-cards'), grab('project-cards'),
    grab('changing-world-cards'), grab('settings'),
  ]);
  return buildData({ experience, projects, world, settings });
}

/**
 * Everything the engine needs, indexed for lookup.
 *
 * @typedef {object} GameData
 * @property {Record<string, {name: string, colour: string, cards: any[]}>} decks
 * @property {any[]} projects
 * @property {any[]} changingWorld
 * @property {any} settings
 * @property {Record<string, any>} cardById
 * @property {Record<string, any>} projectById
 * @property {Record<string, any>} changingWorldById
 * @property {Record<string, string>} deckOf
 * @property {Record<string, any>} anyById
 */
