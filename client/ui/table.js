/**
 * The table.
 *
 * It is given a view of the game (already trimmed down to what one seat is
 * allowed to see) plus the list of things that just happened, and it makes the
 * screen match. The engine decides everything; this file only decides how it
 * looks while it changes.
 *
 * Two ways to play a card, because a table of four on a phone and one person
 * on a laptop want different things: drag it onto a project, or tap it and
 * then tap the project. Both end up calling the same action.
 */

import {
  cardBack, experienceCard, loadManifest, previewCommit, projectCard, worldCard,
} from './cards.js';
import { STAR, art } from './paths.js';

const DECKS = ['class', 'research', 'social'];
const STATS = ['iq', 'eq', 'fq'];
const DECK_LABEL = { class: 'Class', research: 'Research', social: 'Social' };

/**
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {any} options.data
 * @param {(action: any) => void} options.onAction
 * @param {() => void} options.onLeave
 * @param {boolean} options.passAndPlay
 */
export function createTable({ root, data, onAction, onLeave, passAndPlay }) {
  root.replaceChildren(document.getElementById('t-table').content.cloneNode(true));
  // Set in script rather than in the markup, so the same page works whether
  // the art is served at the root or sits beside the page.
  root.querySelector('.board-art').src = art('board.webp');
  const el = {
    screen: root.querySelector('.table'),
    stage: root.querySelector('#stage'),
    nearRail: root.querySelector('#near-rail'),
    standingRail: root.querySelector('#standing-rail'),
    strip: root.querySelector('#seat-strip'),
    hand: root.querySelector('#hand'),
    handTitle: root.querySelector('#hand-title'),
    handActions: root.querySelector('#hand-actions'),
    round: root.querySelector('#round'),
    fly: root.querySelector('#fly'),
    banner: root.querySelector('#banner'),
    curtain: root.querySelector('#curtain'),
    modal: root.querySelector('#modal'),
    seats: [...root.querySelectorAll('.seat')],
    slots: [...root.querySelectorAll('.slot')],
    decks: [...root.querySelectorAll('.deck')],
  };

  // The hand is a sideways scroller. Nothing said so, so mark which way
  // there is more of it every time it moves.
  el.hand.addEventListener('scroll', markHandOverflow, { passive: true });

  /** @type {any} */ let view = null;
  /** @type {Set<string>} */ const picked = new Set();
  /** The seat whose hand is on screen. In pass and play that moves each turn. */
  let showing = null;
  let curtained = false;
  let busy = false;
  let bannerTimer = 0;

  /* ------------------------------------------------------------- sizing */

  // Keep the board square and fully on screen. The browser cannot be talked
  // into shrinking an aspect-ratio box in both directions at once, and a
  // board with its bottom row cut off is worse than one that is a bit small.
  const stageWrap = root.querySelector('.stage-wrap');
  function fitStage() {
    markHandOverflow();
    const style = getComputedStyle(stageWrap);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    // Everything in the column that is not the board. The standing rail has
    // to be in here: it appears mid game, and a board sized without it runs
    // off the top the moment a Changing World card stays on the table.
    const taken = [el.nearRail, el.strip, el.standingRail]
      .filter((n) => n && n.offsetParent !== null)
      .reduce((sum, n) => sum + n.offsetHeight + 10, 0);
    const room = stageWrap.getBoundingClientRect();
    // 220 was a floor the board could not go under, so in a short window the
    // column overflowed in both directions and the decks went off the top.
    // Small and whole beats big and half off the screen.
    const size = Math.max(150, Math.min(room.width - padX, room.height - padY - taken, 760));
    el.stage.style.width = `${Math.floor(size)}px`;
  }
  const watcher = new ResizeObserver(fitStage);
  watcher.observe(stageWrap);

  /* ----------------------------------------------------------- geometry */

  // Kate drew the seats on her board at the compass points and the projects on
  // the diagonals between them. Your own seat always goes to the bottom, so
  // the two projects you can reach are the two nearest your hands.
  const relOf = (seat) => (seat - showing + view.players.length) % view.players.length;
  const seatNodeFor = (seat) => el.seats.find((n) => Number(n.dataset.rel) === relOf(seat));
  const slotNodeFor = (slot) => el.slots.find((n) => Number(n.dataset.relSlot) === relOf(slot));
  const slotForRel = (rel) => (showing + rel) % view.players.length;

  /* ------------------------------------------------------------- drawing */

  function render(events = []) {
    if (!view) return;
    el.round.textContent = view.over
      ? 'The game is over'
      : `Round ${view.round}  ${whoseTurn()}`;

    renderSeats();
    renderDecks();
    renderSlots();
    renderStanding();
    renderHand();
    renderActions();
    fitStage();
    for (const event of events) flash(event);
    openQuestion();
  }

  function whoseTurn() {
    const p = view.players[view.turn.seat];
    if (!p) return '';
    return p.seat === showing ? 'Your turn' : `${p.name} is playing`;
  }

  function renderSeats() {
    for (const node of el.seats) {
      const seat = slotForRel(Number(node.dataset.rel));
      const player = view.players[seat];
      node.replaceChildren();
      node.classList.toggle('is-turn', !view.over && view.turn.seat === seat);
      node.classList.toggle('is-you', seat === showing);

      const label = document.createElement('div');
      label.className = 'seat-label';
      const name = document.createElement('p');
      name.className = 'seat-name';
      // Somebody who left the name as You was labelled "You (you)".
      const isMe = seat === showing;
      name.textContent = isMe && player.name.toLowerCase() !== 'you'
        ? `${player.name} (you)` : player.name;

      const meta = document.createElement('p');
      meta.className = 'seat-meta';
      const held = seat === showing ? player.hand.length : player.handCount ?? 0;
      meta.textContent = `${held} card${held === 1 ? '' : 's'}`
        + (player.skipNextTurn ? ', out next' : '')
        + (player.away ? ', away' : '');
      label.append(name, meta);

      // Kate painted three empty circles on every player's bar, so the slots
      // are already there and only the stars that were won get drawn.
      const stars = document.createElement('div');
      stars.className = 'seat-stars';
      stars.dataset.seat = String(seat);
      for (let i = 0; i < view.rules.starsToWin; i += 1) {
        const cell = document.createElement('span');
        if (i < player.stars) {
          const img = document.createElement('img');
          img.src = STAR;
          img.alt = '';
          cell.append(img);
        } else {
          cell.classList.add('empty');
        }
        stars.append(cell);
      }

      node.append(label, stars);
      node.setAttribute('aria-label',
        `${player.name}, ${player.stars} of ${view.rules.starsToWin} stars, ${held} cards`);
    }
    renderStrip();
  }

  /** The phone version of the three other players, above the board. */
  function renderStrip() {
    el.strip.replaceChildren();
    for (const player of view.players) {
      if (player.seat === showing) continue;
      const chip = document.createElement('p');
      chip.className = `chip${!view.over && view.turn.seat === player.seat ? ' is-turn' : ''}`;
      const name = document.createElement('b');
      name.textContent = player.name;
      const rest = document.createElement('span');
      const held = player.handCount ?? player.hand.length;
      rest.textContent = (player.stars ? `${player.stars} star${player.stars === 1 ? '' : 's'}, ` : '')
        + `${held} card${held === 1 ? '' : 's'}`;
      chip.append(name, rest);
      el.strip.append(chip);
    }
  }

  /** A pile with nothing to deal and nothing to reshuffle back in. */
  function deckDead(deck) {
    const pile = view.decks[deck];
    if (!pile) return true;
    const left = pile.drawCount ?? pile.draw.length;
    return left === 0 && !(view.rules.reshuffleDiscards && (pile.discardCount ?? 0) > 0);
  }

  function renderDecks() {
    const myTurn = view.turn.seat === showing && !view.over;
    const canDraw = myTurn && view.turn.phase === 'draw' && !view.turn.pending;
    for (const node of el.decks) {
      const deck = node.dataset.deck;
      const left = view.decks[deck].drawCount ?? view.decks[deck].draw.length;
      const gone = deckDead(deck);
      node.disabled = !canDraw || gone;
      node.classList.toggle('can-draw', canDraw && !gone);
      node.setAttribute('aria-label',
        `${DECK_LABEL[deck]} deck, ${left} cards left${canDraw ? '. Draw from here' : ''}`);
      let count = node.querySelector('.deck-count');
      if (!count) {
        count = document.createElement('span');
        count.className = 'deck-count';
        node.append(count);
      }
      count.textContent = String(left);
    }
  }

  function renderSlots() {
    const mine = reachableSlots();
    for (const node of el.slots) {
      const index = slotForRel(Number(node.dataset.relSlot));
      const slot = view.slots[index];
      node.replaceChildren();
      node.dataset.slot = String(index);
      if (!slot || !slot.projectId) {
        const empty = document.createElement('p');
        empty.className = 'project-partners';
        empty.textContent = 'No project left';
        node.append(empty);
        node.classList.remove('droppable');
        continue;
      }
      const partners = partnerNames(index);
      node.append(projectCard(data, slot, { partners }));
      // Once this turn's project is chosen, the other one is not a target.
      // It used to keep the dashed outline, invite the drop and then refuse
      // it, which reads as the game being broken rather than as the rule.
      const chosen = view.turn.committedSlot;
      const canDrop = mine.includes(index) && canCommitNow()
        && (chosen === null || chosen === undefined || chosen === index);
      node.classList.toggle('droppable', canDrop);
      node.classList.toggle('near', mine.includes(index));
    }
    // On a narrow screen the two projects you can reach move off the board
    // and into their own row. They keep the left to right order they have on
    // the board, so the one on your left stays the one on your left.
    const rail = ['.slot-sw', '.slot-se']
      .map((pick) => el.slots.find((n) => n.matches(pick)))
      .filter(Boolean)
      .map((n) => n.cloneNode(true));
    el.nearRail.replaceChildren(...rail);
    wireRail();
  }

  /**
   * The Changing World cards sitting on the table. Each shows the card, what
   * has been put on it so far, and what it is still waiting for, because a
   * card you are racing somebody for is no use if you cannot see how close
   * they are.
   */
  function renderStanding() {
    const standing = view.standing ?? [];
    el.standingRail.replaceChildren();
    el.standingRail.hidden = standing.length === 0;
    // The board has to give up some height for this rail, and on a phone the
    // two reachable projects give up some too, so the whole column still fits.
    el.screen.classList.toggle('has-standing', standing.length > 0);
    if (standing.length === 0) return;

    standing.forEach((stand, index) => {
      const box = document.createElement('div');
      box.className = 'standing';
      box.dataset.standing = String(index);
      box.append(worldCard(data, stand.cardId));

      const body = document.createElement('div');
      body.className = 'standing-body';

      // The picture of the card is too small to read at this size, so the
      // name is written out beside it.
      const name = document.createElement('p');
      name.className = 'standing-name';
      name.textContent = data.anyById[stand.cardId]?.title ?? '';
      body.append(name);

      const note = document.createElement('p');
      note.className = 'standing-note';
      note.textContent = waitingFor(stand);
      body.append(note);
      box.append(body);

      const canDrop = canCommitNow()
        && (view.players[showing]?.hand ?? []).some((id) => data.deckOf[id] === stand.deck);
      box.classList.toggle('droppable', canDrop);
      box.addEventListener('click', () => tapStanding(index));
      el.standingRail.append(box);
    });

    // Said once under the rail instead of on every card. Two copies of the
    // same sentence cost a phone most of its board.
    const foot = document.createElement('p');
    foot.className = 'standing-foot';
    foot.textContent = standing.length === 1
      ? 'Whoever puts the last card on it finishes a project and takes the star.'
      : 'Whoever puts the last card on one of these finishes a project and takes the star.';
    el.standingRail.append(foot);
  }

  /** What a standing card still needs, in the words a player would use. */
  function waitingFor(stand) {
    const label = DECK_LABEL[stand.deck];
    if (!stand.matching) {
      const left = Math.max(0, stand.count - stand.cards.length);
      return left === 0
        ? 'It has what it needs.'
        : `Needs ${left} more ${label} card${left === 1 ? '' : 's'}.`;
    }
    const counts = {};
    for (const entry of stand.cards) {
      const subject = data.cardById[entry.cardId]?.title ?? '';
      counts[subject] = (counts[subject] ?? 0) + 1;
    }
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const need = `Needs ${stand.count} ${label} cards of one subject.`;
    return best ? `${need} ${best[1]} ${best[0]} so far.` : need;
  }

  /** Put the cards you have picked onto a card on the table. */
  function tapStanding(index) {
    const stand = view.standing?.[index];
    if (!stand) return;
    if (!canCommitNow()) {
      banner(heldBackByHandRule()
        ? 'That is your last card, and it does not finish the game. Keep one in hand.'
        : 'Nothing more goes down this turn.');
      return;
    }
    const mine = [...picked].filter((id) => data.deckOf[id] === stand.deck);
    if (picked.size === 0) {
      banner(`Pick a ${DECK_LABEL[stand.deck]} card first, then tap this again.`);
      return;
    }
    if (mine.length === 0) {
      banner(`Only ${DECK_LABEL[stand.deck]} cards go on that one.`);
      return;
    }
    picked.clear();
    send({ type: 'placeOnStanding', seat: showing, standing: index, cardIds: mine });
  }

  function wireRail() {
    for (const node of el.nearRail.querySelectorAll('.slot')) {
      node.addEventListener('click', () => tapSlot(Number(node.dataset.slot)));
    }
  }

  function partnerNames(index) {
    const n = view.players.length;
    const a = view.players[index % n];
    const b = view.players[(index + 1) % n];
    const label = (p) => (p.seat === showing ? 'you' : p.name);
    return `${label(a)} and ${label(b)}`;
  }

  function reachableSlots() {
    if (showing === null) return [];
    const n = view.players.length;
    return [(showing - 1 + n) % n, showing % n];
  }

  function canCommitNow() {
    return !view.over && view.turn.seat === showing && view.turn.phase === 'work'
      && !view.turn.pending && view.turn.committedSlot !== -1
      && !heldBackByHandRule();
  }

  /**
   * "Keep one card in hand." True when the player is down to their last card
   * and it is not the card that wins the game, which is the one time they are
   * allowed to put it down. The board asks rather than lets them try and then
   * refuses, which is the same mistake in a different coat.
   */
  function heldBackByHandRule() {
    if (!view.rules.keepOneCard) return false;
    const hand = view.players[showing]?.hand ?? [];
    if (hand.length !== 1) return false;
    const card = data.cardById[hand[0]];
    if (!card) return false;
    if (view.players[showing].stars + 1 < view.rules.starsToWin) return true;
    const stats = ['iq', 'eq', 'fq'];
    return !reachableSlots().some((index) => {
      const slot = view.slots[index];
      if (!slot?.projectId) return false;
      return stats.every((stat) => slot.have[stat] + card[stat] >= slot.need[stat]);
    });
  }

  // What was in the hand last time it was drawn, so that a card which has
  // just arrived can be brought into view. Forgotten when the device changes
  // hands, because the next player's cards are all new to the screen and
  // none of them is the one that was just drawn.
  let shownHand = [];
  let shownFor = -1;

  function renderHand() {
    const me = view.players[showing];
    el.hand.replaceChildren();
    if (showing !== shownFor) {
      shownFor = showing;
      shownHand = [];
    }
    if (!me || me.hand.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'hand-empty';
      empty.textContent = 'No cards in hand. Draw one on your turn.';
      el.hand.append(empty);
      shownHand = [];
      return;
    }
    const arrived = me.hand.filter((id) => !shownHand.includes(id));
    const newest = arrived[arrived.length - 1];
    let newestNode = null;
    const mine = reachableSlots().map((i) => view.slots[i]).filter((s) => s?.projectId);
    for (const id of me.hand) {
      // Winner's Dilemma sits in a hand like a card and behaves like nothing
      // else in the game: it goes into no project, it cannot be dragged, and
      // tapping it asks the one question it exists to ask.
      const held = data.changingWorldById[id];
      if (held) {
        const node = worldCard(data, id);
        node.classList.add('held-world');
        node.tabIndex = 0;
        node.addEventListener('click', () => offerTheWin(id));
        node.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            offerTheWin(id);
          }
        });
        el.hand.append(node);
        if (id === newest) newestNode = node;
        continue;
      }
      const node = experienceCard(data, id);
      if (picked.has(id)) node.classList.add('picked');
      const card = data.cardById[id];
      const anyUse = mine.some((slot) => previewCommit(card, slot).helps > 0);
      if (canCommitNow() && !anyUse) node.classList.add('useless');
      armCard(node, id);
      el.hand.append(node);
      if (id === newest) newestNode = node;
    }
    shownHand = [...me.hand];
    // A drawn card joins the end of the hand, and on a narrow screen the end
    // of the hand is outside the strip the player can see: they tap a deck,
    // nothing appears to happen, and the card they drew is three cards off
    // the edge. Bring it to them. block: nearest so that only the hand
    // scrolls sideways and the page itself stays where it is.
    if (newestNode) {
      newestNode.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
    markHandOverflow();
  }

  /**
   * Show a soft edge and an arrow on whichever side of the hand has more
   * cards than fit. A player who cannot see that the strip scrolls has no
   * reason to try, and on a narrow phone that is a card they do not know
   * they are holding. The 2px slack keeps the arrows off at the ends, where
   * sub pixel widths leave a fraction of a pixel of scroll behind.
   */
  function markHandOverflow() {
    const area = el.hand.parentElement;
    if (!area) return;
    const slack = el.hand.scrollWidth - el.hand.clientWidth;
    const x = el.hand.scrollLeft;
    area.classList.toggle('more-left', slack > 2 && x > 2);
    area.classList.toggle('more-right', slack > 2 && x < slack - 2);
  }

  function renderActions() {
    el.handActions.replaceChildren();
    const myTurn = view.turn.seat === showing && !view.over;

    if (!myTurn) {
      el.handTitle.textContent = view.over ? 'Game over' : `${view.players[view.turn.seat].name} is playing`;
      return;
    }
    if (view.turn.phase === 'draw') {
      // Every pile dead and every pile disabled is a screen with no move on
      // it at all. The rules are fine with this: reaching for an empty deck
      // ends the draw step, which is how the bots get past it. Greying the
      // dead piles out took away the only way a person could say so, and
      // with the discards switched off the game simply stopped, with no
      // button, no explanation and no end.
      if (Object.keys(view.decks).every(deckDead)) {
        el.handTitle.textContent = 'Every deck is empty. There is nothing left to draw.';
        const on = button('Carry on without a card', () => {
          send({ type: 'drawCard', seat: showing, deck: Object.keys(view.decks)[0] });
        });
        on.className = 'go';
        el.handActions.append(on);
        return;
      }
      el.handTitle.textContent = 'Pick a deck and draw a card';
      return;
    }
    if (view.turn.phase === 'work') {
      // Finishing a project closes the turn for building. The line used to
      // go on telling you to play cards, and then tapping and dragging did
      // nothing at all, with no word of explanation.
      if (!canCommitNow()) {
        el.handTitle.textContent = heldBackByHandRule()
          ? 'That is your last card, and it does not finish the game. Keep one in hand.'
          : 'That project is finished. Nothing more goes in this turn.';
        const end = button('Done, end my turn', () => {
          picked.clear();
          send({ type: 'endTurn', seat: showing });
        });
        end.className = 'go';
        el.handActions.append(end);
        return;
      }
      // A finger cannot drag a card onto a project, so leading with that on a
      // touch screen tells most phone players to do the one thing that will
      // not work.
      const touch = window.matchMedia?.('(pointer: coarse)').matches;
      el.handTitle.textContent = picked.size
        ? `${picked.size} card${picked.size === 1 ? '' : 's'} picked. Now tap a project.`
        : touch
          ? 'Tap a card, then tap a project'
          : 'Drag a card onto a project, or tap a card then a project';

      if (picked.size) {
        const clear = button('Put them back', () => {
          picked.clear();
          render();
        });
        el.handActions.append(clear);
      }
      const done = button(picked.size ? 'Finish turn anyway' : 'Done, end my turn',
        () => {
          picked.clear();
          send({ type: 'endTurn', seat: showing });
        });
      done.classList.add('go');
      el.handActions.append(done);
    }
  }

  function button(text, onClick) {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  /* --------------------------------------------------------------- input */

  el.stage.addEventListener('click', (event) => {
    const deck = event.target.closest('.deck');
    if (deck && !deck.disabled) {
      send({ type: 'drawCard', seat: showing, deck: deck.dataset.deck });
      return;
    }
    const slot = event.target.closest('.slot');
    if (slot) tapSlot(Number(slot.dataset.slot));
  });

  root.querySelector('#menu-button').addEventListener('click', openMenu);
  root.querySelector('#help-button').addEventListener('click', showHelp);

  function tapSlot(index) {
    const slot = view.slots[index];
    const chosen = view.turn.committedSlot;
    // Not just the two across the board. The other project beside you, once
    // this turn's project is chosen, is also one you cannot play into: it
    // stopped showing the dashed outline but still answered a tap with
    // "Pick a card first", and then refused the card. Anything you cannot
    // play into opens to be read instead.
    const playable = canCommitNow() && reachableSlots().includes(index)
      && (chosen === null || chosen === undefined || chosen === index);
    if (!playable) {
      if (slot?.projectId) showProject(index);
      return;
    }
    if (picked.size === 0) {
      banner('Pick a card first, then tap the project again.');
      return;
    }
    const cardIds = [...picked];
    picked.clear();
    send({ type: 'commit', seat: showing, slot: index, cardIds });
  }

  /** Tap to pick, or drag to carry a card across to a project. */
  function armCard(node, cardId) {
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        togglePick(cardId);
      }
    });

    node.addEventListener('pointerdown', (event) => {
      if (!canCommitNow() || event.button > 0) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let ghost = null;
      let over = null;

      const move = (e) => {
        const far = Math.hypot(e.clientX - startX, e.clientY - startY) > 9;
        if (!ghost && far) {
          ghost = experienceCard(data, cardId);
          ghost.classList.add('grabbed');
          el.fly.append(ghost);
          node.classList.add('dragging');
          node.setPointerCapture(e.pointerId);
        }
        if (!ghost) return;
        e.preventDefault();
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
        const target = slotUnder(e.clientX, e.clientY);
        if (target !== over) {
          // Slot zero is a real slot, so these have to test for null rather
          // than for truthiness, or the project on your left never lights up.
          if (over !== null) markOver(over, false);
          over = target;
          if (over !== null) markOver(over, true, cardId);
        }
      };

      const up = (e) => {
        node.removeEventListener('pointermove', move);
        node.removeEventListener('pointerup', up);
        node.removeEventListener('pointercancel', up);
        node.classList.remove('dragging');
        if (over !== null) markOver(over, false);
        if (!ghost) {
          togglePick(cardId);
          return;
        }
        ghost.remove();
        const target = slotUnder(e.clientX, e.clientY);
        if (target === null) {
          render();
          return;
        }
        const cardIds = picked.has(cardId) ? [...picked] : [cardId];
        picked.clear();
        send({ type: 'commit', seat: showing, slot: target, cardIds });
      };

      node.addEventListener('pointermove', move);
      node.addEventListener('pointerup', up);
      node.addEventListener('pointercancel', up);
    });
  }

  function togglePick(cardId) {
    if (!canCommitNow()) return;
    if (picked.has(cardId)) picked.delete(cardId);
    else picked.add(cardId);
    render();
  }

  function slotUnder(x, y) {
    for (const node of [...el.slots, ...el.nearRail.querySelectorAll('.slot')]) {
      if (!node.classList.contains('droppable') || !node.isConnected) continue;
      if (node.offsetParent === null) continue;
      const r = node.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return Number(node.dataset.slot);
      }
    }
    return null;
  }

  function markOver(index, on, cardId) {
    for (const node of [...el.slots, ...el.nearRail.querySelectorAll('.slot')]) {
      if (Number(node.dataset.slot) !== index) continue;
      node.classList.toggle('drop-over', on);
    }
    if (on && cardId) {
      const { helps, wastes } = previewCommit(data.cardById[cardId], view.slots[index]);
      banner(wastes > 0
        ? `Adds ${helps} point${helps === 1 ? '' : 's'} it needs, and ${wastes} it does not.`
        : `Adds ${helps} point${helps === 1 ? '' : 's'} it needs.`, 1400);
    }
  }

  /* ---------------------------------------------------------- animations */

  function flash(event) {
    if (event.type === 'cardDrawn') {
      flyFromDeck(event);
      // A card sailing off a deck says somebody drew. It does not say who,
      // or from which deck, and three bots doing it in a row is the part of
      // the game players said they could not follow. Say it in words.
      if (event.seat !== showing && event.deck) {
        banner(`${view.players[event.seat].name} drew a ${DECK_LABEL[event.deck]} card.`, 1900);
      }
      return undefined;
    }
    if (event.type === 'committed') {
      pulseSlot(event.slot);
      if (event.seat !== showing) {
        const project = data.projectById[event.projectId]?.title ?? 'a project';
        const n = event.cardIds.length;
        banner(`${view.players[event.seat].name} put ${n} card${n === 1 ? '' : 's'} into ${project}.`, 1900);
      }
      return undefined;
    }
    if (event.type === 'projectFinished') return celebrate(event);
    if (event.type === 'worldDrawn') {
      // A card that asks something shows itself inside the question it
      // opens. One that settles itself used to leave nothing on screen at
      // all: the table simply changed and the only trace was a line in a
      // log nobody has open.
      if (view.turn.pending) return;
      const card = data.changingWorldById[event.cardId];
      if (!card) return;
      return banner(`${card.title}. ${card.instruction ?? card.blurb ?? ''}`.trim(), 3800);
    }
    if (event.type === 'turnSkipped') return banner(`${view.players[event.seat].name} sits this one out.`);
    if (event.type === 'standingOpened') {
      const card = data.changingWorldById[event.cardId];
      return banner(`${card?.title ?? 'A card'} stays on the table now.`, 3400);
    }
    if (event.type === 'placedOnStanding' && event.seat !== showing) {
      return banner(`${view.players[event.seat].name} put ${event.cardIds.length} card`
        + `${event.cardIds.length === 1 ? '' : 's'} on the table card.`, 2600);
    }
    if (event.type === 'projectReset') {
      const card = data.projectById[event.projectId];
      return banner(`${card?.title ?? 'A project'} went back to the start.`, 3000);
    }
    if (event.type === 'cardGiven' && event.to === showing) {
      return banner(`${view.players[event.from].name} gave you a card.`, 3000);
    }
    if (event.type === 'deckEmpty') return banner(`The ${DECK_LABEL[event.deck]} deck is empty.`);
    if (event.type === 'cardDiscarded' && event.reason === 'worthNothing') {
      // "Worth nothing" on its own reads as nothing happened, and for the two
      // cards that cost you your next turn that is the opposite of the truth.
      // The card goes straight to the pile, so this line is the only chance
      // anybody gets to read what it said.
      const card = data.cardById[event.cardId];
      const says = card.note ? ` ${card.note}.` : '';
      return banner(`${card.title}.${says} It scores nothing, so it goes to the discard pile.`, says ? 4200 : 2600);
    }
    if (event.type === 'traded') {
      return banner(`${view.players[event.seats[0]].name} and ${view.players[event.seats[1]].name} swapped a card.`);
    }
  }

  /** A card lifts off the deck, turns over on the way, and lands. */
  function flyFromDeck(event) {
    if (document.visibilityState === 'hidden') return;
    const deckNode = el.decks.find((n) => n.dataset.deck === event.deck);
    if (!deckNode) return;
    const from = deckNode.getBoundingClientRect();
    const landing = event.seat === showing
      ? el.hand.querySelector(`[data-card-id="${CSS.escape(event.cardId)}"]`)
      : seatNodeFor(event.seat);
    const to = (landing ?? deckNode).getBoundingClientRect();
    if (!to.width) return;

    const ghost = event.seat === showing
      ? experienceCard(data, event.cardId)
      : cardBack(event.deck);
    ghost.classList.add('face-down');
    ghost.style.width = `${from.width}px`;
    ghost.style.left = `${from.left + from.width / 2}px`;
    ghost.style.top = `${from.top + from.height / 2}px`;
    ghost.style.transform = 'translate(-50%, -50%)';
    el.fly.append(ghost);

    if (landing && event.seat === showing) landing.style.visibility = 'hidden';

    const flip = ghost.animate([
      { transform: 'translate(-50%, -50%) rotateY(0deg) scale(1)' },
      { transform: 'translate(-50%, -50%) rotateY(90deg) scale(1.16)', offset: 0.45 },
      { transform: 'translate(-50%, -50%) rotateY(0deg) scale(1)' },
    ], { duration: 620, easing: 'cubic-bezier(0.22,0.61,0.36,1)' });

    setTimeout(() => ghost.classList.remove('face-down'), 290);

    ghost.animate([
      { left: `${from.left + from.width / 2}px`, top: `${from.top + from.height / 2}px`, width: `${from.width}px` },
      { left: `${to.left + to.width / 2}px`, top: `${to.top + to.height / 2}px`, width: `${to.width || from.width}px` },
    ], { duration: 620, easing: 'cubic-bezier(0.22,0.61,0.36,1)', fill: 'forwards' });

    flip.finished.catch(() => {}).then(() => {
      ghost.remove();
      if (landing && event.seat === showing) landing.style.visibility = '';
    });
  }

  function pulseSlot(index) {
    for (const node of nodesForSlot(index)) {
      node.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.14)' }, { filter: 'brightness(1)' }],
        { duration: 500 },
      );
    }
  }

  function celebrate(event) {
    for (const node of nodesForSlot(event.slot)) {
      node.classList.add('just-finished');
      setTimeout(() => node.classList.remove('just-finished'), 950);
    }
    const names = event.partners.map((s) => (s === showing ? 'You' : view.players[s].name));
    banner(`${data.projectById[event.projectId].title} is finished. ${names.join(' and ')} take a gold star.`, 3200);
    for (const seat of event.partners) {
      // The seats were drawn from the new star count a moment ago, so the
      // star is already on the board. Filling another empty circle here drew
      // one too many for as long as the table stood still, and at the end of
      // a game nothing redraws, so somebody who lost was left looking at a
      // winning row. Animate the one that is there.
      const won = seatNodeFor(seat)?.querySelectorAll('.seat-stars span:not(.empty) img');
      const img = won && won[won.length - 1];
      if (!img) continue;
      img.animate(
        [{ transform: 'scale(0.2) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 520, easing: 'cubic-bezier(0.34,1.4,0.64,1)' },
      );
    }
  }

  function nodesForSlot(index) {
    return [...el.slots, ...el.nearRail.querySelectorAll('.slot')]
      .filter((n) => Number(n.dataset.slot) === index && n.offsetParent !== null);
  }

  function banner(text, ms = 2200) {
    el.banner.textContent = text;
    el.banner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { el.banner.hidden = true; }, ms);
  }

  /* ------------------------------------------------------------ questions */

  /** Cards that ask something, and Changing World cards that ask everyone. */
  function openQuestion() {
    // While the device is being handed on, nothing is asked. The question
    // belongs to whoever picks the device up, not to whoever put it down.
    if (curtained) return closeModal();
    const pending = view.turn.pending;
    if (!pending) {
      if (view.over) return showGameOver();
      // A panel the player opened is theirs to close.
      if (modalOwner === 'panel') return;
      return closeModal();
    }

    if (pending.kind === 'discardFromHand') {
      if (pending.seat !== showing) return waitModal(`${view.players[pending.seat].name} is choosing a card to discard.`);
      return chooseCard({
        title: 'That card has a catch',
        body: `Choose a ${DECK_LABEL[pending.deck]} card to discard.`,
        cards: view.players[showing].hand.filter((id) => data.deckOf[id] === pending.deck),
        onPick: (cardId) => send({ type: 'discardFromHand', seat: showing, cardId }),
      });
    }

    const world = view.turn.worldCardId;
    if (pending.kind === 'everyoneDiscards') {
      if (!pending.waiting.includes(showing)) {
        return waitModal('Waiting for everyone else to pick a card.', world);
      }
      return chooseCard({
        title: data.changingWorldById[world]?.title ?? 'The world changes',
        body: `Everyone discards one ${DECK_LABEL[pending.deck]} card. Choose yours.`,
        world,
        cards: view.players[showing].hand.filter((id) => data.deckOf[id] === pending.deck),
        onPick: (cardId) => send({ type: 'worldChoice', seat: showing, cardId }),
      });
    }

    if (pending.kind === 'drawAndGive') {
      if (!pending.waiting.includes(showing)) {
        return waitModal('Waiting for everyone else to decide who to give their card to.', world);
      }
      const mine = pending.drawn?.[showing];
      return choosePlayer({
        world,
        body: 'You drew this. It is not yours to keep: pick somebody to give it to.',
        cardId: mine,
        onPick: (toSeat) => send({ type: 'worldChoice', seat: showing, toSeat }),
      });
    }

    if (pending.kind === 'standingFinish') {
      if (!pending.waiting.includes(showing)) {
        const who = view.players[pending.waiting[0]]?.name ?? 'Somebody';
        return waitModal(`${who} completed it and is choosing a project to finish.`, world);
      }
      return chooseProject({
        world,
        body: 'You completed it. Pick one of the projects beside you to finish outright, and the star is yours alone.',
        options: pending.options ?? [],
        onPick: (slot) => send({ type: 'worldChoice', seat: showing, slot }),
      });
    }

    if (pending.kind === 'resetChosenProject') {
      if (!pending.waiting.includes(showing)) {
        const who = view.players[pending.waiting[0]]?.name ?? 'Somebody';
        return waitModal(`${who} is choosing a project to send back to the start.`, world);
      }
      return chooseProject({
        world,
        body: 'Pick a project to send back to the start. The one across the table from it goes back too.',
        options: pending.options ?? [],
        onPick: (slot) => send({ type: 'worldChoice', seat: showing, slot }),
      });
    }

    if (pending.kind === 'tradeAcross') {
      if (!pending.waiting.includes(showing)) {
        return waitModal('Waiting for everyone else to pick a card.', world);
      }
      const across = view.players[(showing + 2) % view.players.length];
      // Nobody may sit Career Fair out. The only player who gets a way past
      // this is one with nothing they can hand over, which takes an empty
      // hand or a hand holding only a card that cannot leave it.
      const canGo = view.players[showing].hand.filter((id) => !data.changingWorldById[id]);
      if (canGo.length === 0) {
        return waitModal(`You have nothing you can hand over, so you and ${across.name} do not trade.`, world, {
          label: 'Go on',
          onPick: () => send({ type: 'worldChoice', seat: showing, cardId: null }),
        });
      }
      return chooseCard({
        title: data.changingWorldById[world]?.title ?? 'Career Fair',
        body: `Hand one card to ${across.name}, across the table, and take one back. Everybody trades.`,
        world,
        cards: canGo,
        onPick: (cardId) => send({ type: 'worldChoice', seat: showing, cardId }),
      });
    }
  }

  // Whether what is on screen is a question the game is asking, or a panel
  // the player opened themselves. Every repaint runs openQuestion(), and with
  // three bots repainting every 800ms that shut Help and Menu about half a
  // second after they were opened.
  let modalOwner = null;

  function modalShell() {
    // Whatever was on screen before, this is a different modal now, so it is
    // no longer a panel the player opened. Without this line a question that
    // arrives while Help, Menu or a project is open replaces the panel but
    // leaves the flag set, and when the question is over openQuestion() takes
    // the "a panel the player opened is theirs to close" branch and never
    // closes it. The layer is fixed and inset 0, so the whole board under it
    // stops responding and only a reload gets out. The three panels set the
    // flag again straight after calling this.
    modalOwner = null;
    el.modal.hidden = false;
    const box = document.createElement('div');
    box.className = 'modal';
    el.modal.replaceChildren(box);
    return box;
  }

  function closeModal() {
    modalOwner = null;
    el.modal.hidden = true;
    el.modal.replaceChildren();
  }

  function waitModal(text, world, only) {
    const box = modalShell();
    if (world) box.append(worldWrap(world));
    const p = document.createElement('p');
    p.textContent = text;
    box.append(p);
    // A wait with one button on it: used where the game is not asking the
    // player anything but still needs them to say they have read it.
    if (only) {
      const row = document.createElement('div');
      row.className = 'row';
      const go = button(only.label, only.onPick);
      go.className = 'primary';
      row.append(go);
      box.append(row);
    }
  }

  function worldWrap(worldId) {
    const wrap = document.createElement('div');
    wrap.className = 'world-card';
    const card = data.changingWorldById[worldId];
    wrap.append(worldCard(data, worldId, { big: true }));
    const blurb = document.createElement('p');
    blurb.className = 'sheet-note';
    blurb.textContent = card.blurb;
    wrap.append(blurb);
    return wrap;
  }

  function chooseCard({ title, body, cards, onPick, world }) {
    const box = modalShell();
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.textContent = body;
    const row = document.createElement('div');
    row.className = 'choices';
    for (const id of cards) {
      const node = experienceCard(data, id);
      node.addEventListener('click', () => { closeModal(); onPick(id); });
      row.append(node);
    }
    if (world) {
      // The card itself is the heading. Printing its name again above it only
      // says the same thing twice.
      box.append(worldWrap(world), p, row);
    } else {
      const h = document.createElement('h2');
      h.textContent = title;
      box.append(h, p, row);
    }
  }

  /** One card of your own, and a button for each of the other players. */
  function choosePlayer({ world, body, cardId, onPick }) {
    const box = modalShell();
    if (world) box.append(worldWrap(world));
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.textContent = body;
    box.append(p);
    if (cardId) {
      // Not .choices. A card in that row has a pointer cursor and lifts when
      // you hover it, and this one does nothing when tapped: it is the card
      // you drew, shown so you can read it before you decide who gets it.
      const row = document.createElement('div');
      row.className = 'shown-card';
      row.append(experienceCard(data, cardId));
      box.append(row);
    }
    const foot = document.createElement('div');
    foot.className = 'row';
    for (const player of view.players) {
      if (player.seat === showing) continue;
      foot.append(button(`Give it to ${player.name}`, () => { closeModal(); onPick(player.seat); }));
    }
    box.append(foot);
  }

  /** The projects on the table, to pick one of. */
  function chooseProject({ world, body, options, onPick }) {
    const box = modalShell();
    if (world) box.append(worldWrap(world));
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.textContent = body;
    const row = document.createElement('div');
    row.className = 'choices';
    for (const index of options) {
      const slot = view.slots[index];
      if (!slot?.projectId) continue;
      const node = projectCard(data, slot);
      node.addEventListener('click', () => { closeModal(); onPick(index); });
      row.append(node);
    }
    box.append(p, row);
  }

  function showGameOver() {
    const box = modalShell();
    const champs = Array.isArray(view.winner) ? view.winner : view.winner === null ? [] : [view.winner];
    const names = (seats) => seats.map((s) => view.players[s].name).join(' and ');
    const h = document.createElement('h2');
    // A seat can be called You, and "You wins" is not English. The engine has
    // the same rule for its log lines.
    const winVerb = champs.length === 1 && String(view.players[champs[0]].name).trim().toLowerCase() !== 'you'
      ? 'wins'
      : 'win';
    if (champs.length === 1) h.textContent = `${names(champs)} ${winVerb}`;
    else if (champs.length > 1) h.textContent = `${names(champs)} win together`;
    else if (view.ranOut && view.leaders?.length) {
      h.textContent = `Nobody reached ${view.rules.starsToWin} stars`;
    } else h.textContent = `Nobody reached ${view.rules.starsToWin} stars`;

    const stars = document.createElement('div');
    stars.className = 'winner-stars';
    const shown = champs.length ? view.players[champs[0]].stars : 0;
    for (let i = 0; i < shown; i += 1) {
      const img = document.createElement('img');
      img.src = STAR;
      img.alt = '';
      stars.append(img);
    }
    const table = document.createElement('div');
    table.className = 'log-strip';
    for (const p of view.players) {
      const line = document.createElement('p');
      line.textContent = `${p.name}: ${p.stars} star${p.stars === 1 ? '' : 's'}`;
      table.append(line);
    }
    // A game won with Winner's Dilemma did not end on stars, and the screen
    // should not let that pass as an ordinary win. The card's own words are
    // the honest summary of it.
    const wonWith = view.wonWith ? data.changingWorldById[view.wonWith] : null;
    const how = document.createElement('p');
    if (wonWith) {
      how.className = 'sheet-note won-with';
      how.textContent = `${names(champs)} played ${wonWith.title}. The game ended there: `
        + `${champs.length === 1 && champs[0] === showing ? 'you' : 'they'} won by using AI, `
        + 'not by skill or strategy.';
    }

    const summary = document.createElement('p');
    summary.className = 'sheet-note';
    const count = `${view.finished.length} project${view.finished.length === 1 ? '' : 's'} finished in ${view.round} round${view.round === 1 ? '' : 's'}.`;
    summary.textContent = view.ranOut
      ? `${count} The game stopped at the round limit. ${
        view.leaders?.length
          ? `${names(view.leaders)} finished ahead.`
          : 'Nobody finished a project.'}`
      : count;
    const row = document.createElement('div');
    row.className = 'row';
    const again = button('Back to the menu', onLeave);
    again.className = 'primary';
    row.append(again);
    box.append(h, stars, ...(wonWith ? [how] : []), summary, table, row);
  }

  /** One project, big enough to read, for a project you cannot play into. */
  function showProject(index) {
    const slot = view.slots[index];
    if (!slot?.projectId) return;
    const box = modalShell();
    modalOwner = 'panel';
    const wrap = document.createElement('div');
    wrap.className = 'project-read';
    wrap.append(projectCard(data, slot, { partners: partnerNames(index), big: true }));
    const row = document.createElement('div');
    row.className = 'row';
    const close = button('Got it', closeModal);
    close.className = 'primary';
    row.append(close);
    box.append(wrap, row);
  }

  /**
   * Winner's Dilemma, tapped. The card is read out in full, because the card
   * says to read it out, and because nobody should end a game by mistake.
   * Nothing here nudges either way: that is the whole point of the card.
   */
  function offerTheWin(cardId) {
    const card = data.changingWorldById[cardId];
    if (!card) return;
    const box = modalShell();
    modalOwner = 'panel';
    box.append(worldWrap(cardId));
    const mine = view.turn.seat === showing && !view.over;
    const p = document.createElement('p');
    p.className = 'sheet-note';
    p.textContent = mine
      ? 'Play it and the game stops here, with you as the winner. Keep it and nobody at the table ever knows you had it.'
      : 'You can play it on your own turn. Until then it stays in your hand and nobody else can see it.';
    box.append(p);
    const row = document.createElement('div');
    row.className = 'row';
    if (mine) {
      const yes = button('Play it and win', () => {
        closeModal();
        send({ type: 'playWinningCard', seat: showing, cardId });
      });
      yes.className = 'primary';
      row.append(yes);
    }
    row.append(button(mine ? 'Not now' : 'Close', closeModal));
    box.append(row);
  }

  function showHelp() {
    const box = modalShell();
    modalOwner = 'panel';
    box.innerHTML = `
      <h2>How a turn goes</h2>
      <p class="sheet-note">Every card is worth some IQ, EQ and FQ: what you know, how you get on with people, and how you handle money. Projects ask for all three, which is why no one deck will finish one.</p>
      <p class="sheet-note">First draw. Tap one of the three decks in the middle: Class, Research or Social. The card goes into your hand, unless it is worth nothing, in which case it is read out and thrown away.</p>
      <p class="sheet-note">Then work. Pick one of the two projects beside you and put in as many cards as you like. You and the player on the other side of that project are building it together, so anything either of you adds counts.</p>
      <p class="sheet-note">${view.rules.creditForProject === 'finisher'
        ? `When a project has all the IQ, EQ and FQ it asked for it is done, and only the player who put the last card in takes the gold star. You build it together and one of you turns it in, so when you add is as much of a choice as what.`
        : `When a project has all the IQ, EQ and FQ it asked for, you both take a gold star.`} First to ${view.rules.starsToWin} stars wins.</p>
      ${view.rules.keepOneCard
        ? '<p class="sheet-note">Keep at least one card in hand. The only card you may play out of your last one is the card that wins you the game.</p>'
        : ''}
      <p class="sheet-note">A Changing World card happens to everybody at once, and then you draw again.</p>
      ${(view.standing ?? []).length > 0
        ? `<p class="sheet-note">Two of them stay on the table instead, under the board, and collect cards from anybody. Tap a card of yours, then tap the one you want it on. That is not your project for the turn. Whoever puts the last card on it finishes one of their own projects at once and takes the star.</p>`
        : ''}`;
    const row = document.createElement('div');
    row.className = 'row';
    const close = button('Got it', closeModal);
    close.className = 'primary';
    row.append(close);
    box.append(row);
  }

  function openMenu() {
    const box = modalShell();
    modalOwner = 'panel';
    const h = document.createElement('h2');
    h.textContent = 'Menu';
    const list = document.createElement('div');
    list.className = 'log-strip';
    for (const line of view.log.slice(-14)) {
      const p = document.createElement('p');
      p.textContent = `Round ${line.round}. ${line.text}`;
      list.append(p);
    }
    const row = document.createElement('div');
    row.className = 'row';
    // Keep playing is the recommended one. Leaving throws the game away and
    // nothing is saved, so it is neither highlighted nor done on one tap.
    const stay = button('Keep playing', closeModal);
    stay.className = 'primary';
    row.append(stay);
    let armed = false;
    const leave = button('Leave the game', () => {
      if (armed) return onLeave();
      armed = true;
      leave.textContent = 'Really leave? Nothing is saved';
      leave.classList.add('danger');
    });
    row.append(leave);
    box.append(h, list, row);
  }

  /* -------------------------------------------------------- the handover */

  /**
   * In pass and play the device travels round the table, so between turns the
   * screen covers itself and waits for the next person to say they have it.
   */
  // Turns that vanished while the screen was covered. Banners replace one
  // another, so replaying every held event would show only the last one;
  // a turn nobody saw happen is the one thing that has to be said out loud.
  let skippedWhileCovered = [];

  function maybeCurtain() {
    if (!passAndPlay || view.over) return false;
    const next = nextActor();
    if (next === null || next === showing) return false;
    curtained = true;
    // Whatever was being announced belonged to the turn that just ended. Left
    // up, the next player picks the device up and reads somebody else's card,
    // or a star they did not take, as their own.
    clearTimeout(bannerTimer);
    el.banner.hidden = true;
    const player = view.players[next];
    el.curtain.hidden = false;
    el.curtain.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'pass-to';
    const h = document.createElement('h2');
    h.textContent = `Pass to ${player.name}`;
    const note = document.createElement('p');
    note.textContent = 'Hand the device over. Nobody else should look at the next screen.';
    const stars = document.createElement('div');
    stars.className = 'stars-so-far';
    for (let i = 0; i < player.stars; i += 1) {
      const img = document.createElement('img');
      img.src = STAR;
      img.alt = '';
      stars.append(img);
    }
    const go = button(`I am ${player.name}`, () => {
      curtained = false;
      el.curtain.hidden = true;
      showing = next;
      picked.clear();
      const missed = [...new Set(skippedWhileCovered)];
      skippedWhileCovered = [];
      render();
      if (missed.length) {
        const names = missed.map((s) => view.players[s].name);
        const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
        banner(`${who} sat that one out.`, 4200);
      }
    });
    go.className = 'primary';
    wrap.append(h, note, stars, go);
    el.curtain.append(wrap);
    return true;
  }

  /** Who the device should be in front of next. */
  function nextActor() {
    const pending = view.turn.pending;
    if (pending) {
      if (pending.kind === 'discardFromHand') return pending.seat;
      return pending.waiting[0] ?? view.turn.seat;
    }
    return view.turn.seat;
  }

  /* ----------------------------------------------------------------- api */

  function send(action) {
    if (busy) return;
    onAction(action);
  }

  return {
    /**
     * @param {any} next the view for whoever should be looking at this screen
     * @param {any[]} events what just happened
     */
    update(next, events = []) {
      const first = view === null;
      view = next;
      if (showing === null) showing = next.youAre ?? 0;
      if (!passAndPlay) showing = next.youAre ?? showing;
      if (first) render(events);
      else if (passAndPlay && maybeCurtain()) {
        // The screen is covered, so draw the new state underneath it quietly.
        // A skipped turn still has to be remembered: otherwise the device
        // simply jumps a player and the next one is never told why.
        for (const event of events) {
          if (event.type === 'turnSkipped') skippedWhileCovered.push(event.seat);
        }
        render([]);
      } else {
        render(events);
      }
    },
    setBusy(value) { busy = value; },
    say: banner,
    destroy() {
      clearTimeout(bannerTimer);
      watcher.disconnect();
      root.replaceChildren();
    },
  };
}

export { loadManifest, DECKS, STATS };
