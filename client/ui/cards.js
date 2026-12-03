/**
 * Building a card out of Kate's paint plus the data files.
 *
 * Her printed cards have the words and the numbers baked into the picture.
 * The app uses blank frames cut from those same cards (see tools/art) and
 * prints the text over the top, so changing a number in data/ changes the card
 * on screen. The three pip circles are part of her painting, and their centres
 * come from client/art/manifest.json, which the art tool worked out by finding
 * the circles rather than by anyone measuring them by hand.
 */

import { art } from './paths.js';

/** @type {{frames: Record<string, {aspect: number, pips: {x: number, y: number, r: number}[]}>}} */
let manifest = { frames: {} };

const TEMPLATE = () => document.getElementById('t-card');

export async function loadManifest() {
  const res = await fetch(art('manifest.json'));
  manifest = await res.json();
  return manifest;
}

export function frameInfo(kind) {
  return manifest.frames[kind] ?? { aspect: 0.827, pips: [] };
}

/**
 * Put the card's drawing on it, if one has been painted yet. The manifest
 * lists them, so a card without one leaves the space empty rather than
 * asking the server for a file that is not there.
 * @param {HTMLElement} node a card built by shell()
 * @param {string} id the project, Changing World or experience card id
 */
function setDrawing(node, id, big = false) {
  const slot = node.querySelector('.card-art');
  if (!slot) return;
  // The manifest maps a card to its drawing rather than listing ids,
  // because five different Class cards all say Social Sciences and all want
  // the same picture.
  const name = (manifest.drawings ?? {})[id];
  if (!name) {
    slot.remove();
    return;
  }
  // Measured on the real board: an experience card carries one short line
  // and its words stop around a third of the way down, which leaves a clear
  // band above the pigment circles. A project or Changing World card
  // carries a title and a line of flavour or instruction, and on the small
  // card at the table those already reach the circles. There is no room for
  // both, and the playtest that asked for pictures also said the words were
  // hard to read, so the words win and the drawing waits for the big view.
  const roomy = node.dataset.kind === 'class' || node.dataset.kind === 'research'
    || node.dataset.kind === 'social';
  if (!roomy && !big) {
    slot.remove();
    return;
  }
  slot.style.setProperty('--art', `url("${art(`cards/${name}.svg`)}")`);
  slot.hidden = false;
  // Only now do the words get a floor. A card with no drawing keeps the
  // whole face, which is how every card looked before this.
  const floor = getComputedStyle(node).getPropertyValue('--art-floor').trim() || '40%';
  node.style.setProperty('--text-floor', `calc(${floor} + 17%)`);
}

/** Shell of a card, with the right frame picture and shape. */
function shell(kind) {
  const node = TEMPLATE().content.firstElementChild.cloneNode(true);
  const info = frameInfo(kind);
  node.style.setProperty('--frame', `url("${art(`frame-${kind}.webp`)}")`);
  node.style.setProperty('--back', `url("${art(`back-${kind === 'world' ? 'project' : kind}.webp`)}")`);
  node.style.setProperty('--card-aspect', String(info.aspect));
  // Where the drawing can go: above the painted pigment circles, which are
  // part of Kate's picture and cannot move. Measured off them rather than
  // guessed, so a frame with its circles in a different place still works.
  const pipTop = info.pips.length
    ? Math.min(...info.pips.map((pip) => pip.y - pip.r))
    : 0.62;
  node.style.setProperty('--art-floor', `${((1 - pipTop) * 100 + 3).toFixed(1)}%`);
  node.dataset.kind = kind;
  return node;
}

/**
 * One experience card: Class, Research or Social.
 * @param {any} data
 * @param {string} cardId
 * @param {{faceDown?: boolean}} [options]
 */
export function experienceCard(data, cardId, options = {}) {
  const deck = data.deckOf[cardId];
  const card = data.cardById[cardId];
  const node = shell(deck);
  node.dataset.cardId = cardId;
  node.dataset.deck = deck;
  setDrawing(node, cardId);
  node.querySelector('.card-title').textContent = card.title;
  const note = node.querySelector('.card-note');
  if (card.note) note.textContent = card.note;
  else note.remove();

  const pips = node.querySelector('.card-pips');
  const places = frameInfo(deck).pips;
  ['iq', 'eq', 'fq'].forEach((stat, i) => {
    const place = places[i];
    if (!place) return;
    pips.append(pip(place, `${card[stat]}`, stat.toUpperCase()));
  });

  if (options.faceDown) node.classList.add('face-down');
  node.setAttribute('role', 'button');
  node.tabIndex = 0;
  node.setAttribute('aria-label', describe(card, deck));
  return node;
}

/** The pink project card, with its pips counting down as cards go in. */
export function projectCard(data, slot, options = {}) {
  const project = data.projectById[slot.projectId];
  const node = shell('project');
  node.dataset.projectId = slot.projectId;
  setDrawing(node, slot.projectId, options.big === true);
  node.querySelector('.card-title').textContent = project.title;
  const note = node.querySelector('.card-note');
  note.className = 'card-blurb';
  note.textContent = project.blurb;

  const pips = node.querySelector('.card-pips');
  const places = frameInfo('project').pips;
  ['iq', 'eq', 'fq'].forEach((stat, i) => {
    const place = places[i];
    if (!place) return;
    const need = slot.need[stat];
    const have = Math.min(slot.have[stat], need);
    const left = Math.max(0, need - slot.have[stat]);
    const el = pip(place, left === 0 ? '' : String(left), stat.toUpperCase(), left === 0);
    el.style.setProperty('--fill', `${need === 0 ? 100 : Math.round((have / need) * 100)}%`);
    pips.append(el);
  });

  node.setAttribute('aria-label', describeProject(project, slot));
  if (options.plain) return node;

  const wrap = document.createElement('div');
  wrap.className = 'project';
  wrap.append(node, meter(slot));
  if (options.partners) {
    const who = document.createElement('p');
    who.className = 'project-partners';
    who.textContent = options.partners;
    wrap.append(who);
  }
  return wrap;
}

/** The gold and cream Changing World card, cut from a slot on Kate's board. */
export function worldCard(data, cardId, options = {}) {
  const card = data.changingWorldById[cardId];
  const node = shell('world');
  node.dataset.cardId = cardId;
  setDrawing(node, cardId, options.big === true);
  node.querySelector('.card-title').textContent = card.title;
  node.querySelector('.card-note').textContent = card.instruction;
  node.setAttribute('aria-label', `Changing World card. ${card.title}. ${card.instruction}`);
  // A Changing World card's rule runs from one line on Campus Festival to a
  // whole paragraph on Winner's Dilemma, and the card is the same size
  // either way. The words are the card, so the type and the drawing give way
  // to them rather than the other way round. Only in the big view: the small
  // one never shows a drawing and the words already have the whole face.
  //
  // The rule leaves the block it shares with the title and takes a box of
  // its own in the lower half, which is where the printed card puts it. Kept
  // in that block the two were centred together in the top third and the
  // bottom half of the card stayed empty, which is what held the type down
  // to about three fifths of the title. In its own box it sets at nearly the
  // same size as the title, as it does on the printed sheet.
  if (options.big) {
    const chars = card.instruction.length;
    const rule = node.querySelector('.card-note');
    rule.classList.add('world-rule');
    node.append(rule);
    //
    // The printed sheet fits its type in the browser that lays it out, which
    // this cannot do: the card is measured only once the caller has put it on
    // the page. So the sizes are the ones that fit, found by rendering all
    // ten and stepping each up until it overflowed. The worst card in each
    // band sets that band's size, so a longer rule written later is the case
    // to check: tools/print/cards.js prints the same text and will say if it
    // has outgrown this.
    node.style.setProperty('--art-floor', '52%');
    if (chars > 200) {
      node.querySelector('.card-art')?.remove();
      node.style.setProperty('--rule-top', '40%');
      node.style.setProperty('--note-size', '5.8cqw');
    } else if (chars > 85) {
      node.style.setProperty('--note-size', '7.2cqw');
    } else {
      node.style.setProperty('--note-size', '9.8cqw');
    }
  }
  return node;
}

/** A face down card, for the deal and for other people's hands. */
export function cardBack(deck) {
  const node = shell(deck);
  node.classList.add('face-down');
  node.querySelector('.card-text').remove();
  return node;
}

function pip(place, value, label, done = false) {
  const el = document.createElement('span');
  el.className = `pip${done ? ' done' : ''}`;
  el.style.left = `${place.x * 100}%`;
  el.style.top = `${place.y * 100}%`;
  el.style.setProperty('--pip-r', `${place.r * 100}cqw`);
  const fill = document.createElement('i');
  fill.className = 'pip-fill';
  const text = document.createElement('span');
  text.className = 'pip-label';
  text.innerHTML = done
    ? '<b>&#10003;</b>'
    : `<b>${value}</b><em>${label}</em>`;
  el.append(fill, text);
  return el;
}

function meter(slot) {
  const wrap = document.createElement('div');
  wrap.className = 'project-meter';
  for (const stat of ['iq', 'eq', 'fq']) {
    const bar = document.createElement('div');
    const need = slot.need[stat];
    const pct = need === 0 ? 100 : Math.min(100, Math.round((slot.have[stat] / need) * 100));
    bar.className = pct >= 100 ? 'meter full' : 'meter';
    bar.style.setProperty('--pct', `${pct}%`);
    bar.title = `${stat.toUpperCase()} ${Math.min(slot.have[stat], need)} of ${need}`;
    bar.innerHTML = '<i></i>';
    wrap.append(bar);
  }
  return wrap;
}

/* ---------------------------------------------------------- plain English */

export function describe(card, deck) {
  const bits = [`${deck} card`, card.title];
  const worth = ['iq', 'eq', 'fq']
    .filter((s) => card[s] > 0)
    .map((s) => `${card[s]} ${s.toUpperCase()}`);
  bits.push(worth.length ? `worth ${worth.join(', ')}` : 'worth nothing');
  if (card.note) bits.push(card.note);
  return bits.join('. ');
}

export function describeProject(project, slot) {
  const left = ['iq', 'eq', 'fq']
    .map((s) => ({ s, n: Math.max(0, slot.need[s] - slot.have[s]) }))
    .filter((x) => x.n > 0)
    .map((x) => `${x.n} ${x.s.toUpperCase()}`);
  return `Project. ${project.title}. ${left.length ? `still needs ${left.join(', ')}` : 'finished'}`;
}

/** What one card would do to a project, used for the preview while dragging. */
export function previewCommit(card, slot) {
  let helps = 0;
  let wastes = 0;
  for (const stat of ['iq', 'eq', 'fq']) {
    const room = Math.max(0, slot.need[stat] - slot.have[stat]);
    helps += Math.min(card[stat], room);
    wastes += Math.max(0, card[stat] - room);
  }
  return { helps, wastes };
}
