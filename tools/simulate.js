#!/usr/bin/env node
/**
 * Play the real game thousands of times and report what happens.
 *
 * This runs the same engine the app runs, with the bot from shared/engine, so
 * the numbers below describe the game the team is actually playtesting rather
 * than a separate model of it.
 *
 *   node tools/simulate.js                        the standard sweep
 *   node tools/simulate.js --games 500            more games per setting
 *   node tools/simulate.js --scale 0.6 --games 200
 *   node tools/simulate.js --csv out.csv          one row per game
 */

import { writeFileSync } from 'node:fs';

import { botAction, deckAverages } from '../shared/engine/bot.js';
import { STATS, applyAction, createGame, overshoot } from '../shared/engine/game.js';
import { loadData } from '../shared/engine/load-node.js';

const data = loadData();
const averages = deckAverages(data);

const NAMES = ['Kate', 'Shuman', 'Yuanzhe', 'Xi'];
const players = NAMES.map((name, i) => ({ id: `p${i}`, name }));

/**
 * Play one game to the end and describe it.
 * @param {object} options
 * @returns {object} one row of the log
 */
export function playOne({ seed, scale, statScale, label, reshuffle, starsToWin = 3, maxRounds = 40, patience = 0 }) {
  let state = createGame({
    data,
    seed,
    players,
    settings: {
      defaultProjectSize: 'custom',
      projectSizes: { custom: statScale ? { label: 'custom', statScale } : { label: 'custom', scale } },
      reshuffleDiscards: reshuffle,
      starsToWin,
      maxRounds,
    },
  });

  let turns = 0;
  let commits = 0;
  let cardsCommitted = 0;
  let wasted = 0;
  /** @type {Record<string, number>} the stat that was still missing when a project finished */
  const lastStat = { iq: 0, eq: 0, fq: 0 };
  let guard = 0;

  while (!state.over && guard < 40000) {
    guard += 1;
    const seat = pendingSeat(state) ?? state.turn.seat;
    const action = botAction(state, seat, data, { averages, patience });
    if (!action) break;

    // Note which stat the project was waiting on just before it was finished.
    if (action.type === 'commit') {
      const slot = state.slots[action.slot];
      const missing = STATS.filter((s) => slot.have[s] < slot.need[s]);
      const after = applyAction(state, action, data);
      if (after.events.some((e) => e.type === 'projectFinished')) {
        if (missing.length === 1) lastStat[missing[0]] += 1;
      }
      commits += 1;
      cardsCommitted += action.cardIds.length;
      for (const e of after.events) {
        if (e.type === 'projectFinished') wasted += e.overshoot;
      }
      state = after.state;
      continue;
    }

    if (action.type === 'endTurn') turns += 1;
    state = applyAction(state, action, data).state;
  }

  const stars = state.players.map((p) => p.stars);
  return {
    seed,
    setting: label ?? String(scale),
    reshuffle,
    ended: state.over && state.winner !== null && !ranOutOfRounds(state),
    ranOut: ranOutOfRounds(state),
    rounds: state.round,
    turns,
    projects: state.finished.length,
    winner: Array.isArray(state.winner) ? 'tie' : state.winner === null ? 'none' : NAMES[state.winner],
    tied: Array.isArray(state.winner),
    stars: stars.join('/'),
    maxStars: Math.max(...stars),
    commits,
    cardsCommitted,
    wasted,
    lastIq: lastStat.iq,
    lastEq: lastStat.eq,
    lastFq: lastStat.fq,
    worldPlayed: (state.worldPlayed ?? []).length,
  };
}

function ranOutOfRounds(state) {
  return state.round > state.rules.maxRounds;
}

/** During a Changing World card, several seats owe an answer before play goes on. */
function pendingSeat(state) {
  const p = state.turn.pending;
  if (!p) return null;
  if (p.kind === 'discardFromHand') return p.seat;
  return p.waiting[0] ?? null;
}

/* ------------------------------------------------------------- reporting */

function median(values) {
  if (values.length === 0) return null;
  const v = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

function summarise(rows) {
  const ended = rows.filter((r) => r.ended);
  const lastTotals = rows.reduce((a, r) => ({
    iq: a.iq + r.lastIq, eq: a.eq + r.lastEq, fq: a.fq + r.lastFq,
  }), { iq: 0, eq: 0, fq: 0 });
  const lastSum = lastTotals.iq + lastTotals.eq + lastTotals.fq || 1;
  return {
    games: rows.length,
    endedPct: Math.round((ended.length / rows.length) * 100),
    medianRounds: median(ended.map((r) => r.rounds)),
    medianProjects: median(rows.map((r) => r.projects)),
    tiedPct: Math.round((rows.filter((r) => r.tied).length / rows.length) * 100),
    medianWaste: median(rows.map((r) => r.wasted)),
    lastStat: {
      iq: Math.round((lastTotals.iq / lastSum) * 100),
      eq: Math.round((lastTotals.eq / lastSum) * 100),
      fq: Math.round((lastTotals.fq / lastSum) * 100),
    },
  };
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

function flag(name, fallback) {
  const value = arg(name, null);
  if (value === null) return fallback;
  return value !== 'false' && value !== 'off' && value !== '0';
}

/**
 * The settings the balance notes in docs/balance.md are built from. Every row
 * in that table can be reproduced from the command line, including the one
 * that ships as the recommended setting, which is the whole point of keeping
 * the simulator in the repo.
 */
const SWEEP = [
  { label: "Kate's numbers", scale: 1.0, reshuffle: false },
  { label: 'short game 60%', scale: 0.6, reshuffle: false },
  { label: "Kate's numbers", scale: 1.0, reshuffle: true },
  { label: 'all at 80%', scale: 0.8, reshuffle: true },
  { label: 'all at 70%', scale: 0.7, reshuffle: true },
  { label: 'short game 60%', scale: 0.6, reshuffle: true },
  { label: 'all at 50%', scale: 0.5, reshuffle: true },
  { label: 'EQ halved only', statScale: { iq: 1, eq: 0.5, fq: 1 }, reshuffle: true },
  { label: 'EQ .5 and FQ .6', statScale: { iq: 1, eq: 0.5, fq: 0.6 }, reshuffle: true },
  { label: 'EQ .35 and FQ .4', statScale: { iq: 1, eq: 0.35, fq: 0.4 }, reshuffle: true },
];

/** Work out what to run from the flags, or fall back to the whole sweep. */
function chooseSettings() {
  const size = arg('size', null);
  const scale = arg('scale', null);
  const eq = arg('eq', null);
  const fq = arg('fq', null);
  const iq = arg('iq', null);
  const reshuffle = flag('reshuffle', true);

  if (size) {
    const preset = data.settings.projectSizes[size];
    if (!preset) {
      const known = Object.keys(data.settings.projectSizes).join(', ');
      console.error(`There is no project size called "${size}". The ones in data/settings.json are: ${known}`);
      process.exit(1);
    }
    return [{
      label: preset.label,
      ...(preset.statScale ? { statScale: preset.statScale } : { scale: preset.scale }),
      reshuffle,
    }];
  }
  if (eq !== null || fq !== null || iq !== null) {
    const statScale = { iq: Number(iq ?? 1), eq: Number(eq ?? 1), fq: Number(fq ?? 1) };
    return [{ label: `iq ${statScale.iq} eq ${statScale.eq} fq ${statScale.fq}`, statScale, reshuffle }];
  }
  if (scale !== null) {
    return [{ label: `all at ${Math.round(Number(scale) * 100)}%`, scale: Number(scale), reshuffle }];
  }
  return SWEEP;
}

function main() {
  const games = Number(arg('games', 200));
  const csvPath = arg('csv', null);
  const settings = chooseSettings();

  const all = [];
  console.log(`3Q balance run, ${games} games per setting, playing the shipped rules\n`);
  console.log('project size      reshuffle   ended   median rounds   median projects   shared wins   last stat filled (iq/eq/fq)');
  console.log('-'.repeat(118));

  for (const setting of settings) {
    const rows = [];
    for (let i = 0; i < games; i += 1) {
      rows.push(playOne({ seed: `${setting.label}-${setting.reshuffle}-${i}`, ...setting }));
    }
    all.push(...rows);
    const s = summarise(rows);
    console.log(
      `${setting.label.padEnd(17)} ${String(setting.reshuffle).padEnd(11)} ${String(s.endedPct + '%').padEnd(7)} `
      + `${String(s.medianRounds ?? '-').padEnd(15)} ${String(s.medianProjects).padEnd(17)} `
      + `${String(s.tiedPct + '%').padEnd(13)} ${s.lastStat.iq}% / ${s.lastStat.eq}% / ${s.lastStat.fq}%`,
    );
  }

  if (csvPath) {
    const keys = Object.keys(all[0]);
    const lines = [keys.join(','), ...all.map((r) => keys.map((k) => r[k]).join(','))];
    writeFileSync(csvPath, lines.join('\n') + '\n');
    console.log(`\nwrote ${all.length} rows to ${csvPath}`);
  }

  console.log('\n"last stat filled" is which of IQ, EQ or FQ a project was still waiting on right');
  console.log('before it was finished. A high share for one stat means that stat is the bottleneck.');
  console.log('"shared wins" is how often two partners reached the last star on the same project.');
  console.log('\nFlags: --games 200  --size balanced  --scale 0.6  --eq 0.5 --fq 0.6  --reshuffle false  --csv out.csv');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
