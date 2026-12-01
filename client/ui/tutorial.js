/**
 * The short walk through a turn.
 *
 * It is not a video or a fake screenshot. It deals a real game against three
 * bots and talks you through your first turn on it, so the thing you learn on
 * is the thing you then play. Each step either waits for you to do something
 * or waits for you to say you have read it.
 */

const STEPS = [
  {
    id: 'board',
    at: '.deck-tray',
    title: 'This is the table',
    body: 'This is a real game against three bots, not a demonstration, so everything you do here counts. You are at the bottom. The three decks in the middle are Class in green, Research in blue and Social in purple. A project sits between you and each neighbour.',
    next: 'Show me a turn',
  },
  {
    id: 'draw',
    at: '.deck-tray',
    title: 'Every turn starts with a draw',
    body: 'Pick the deck that gives what your project is short of. Class is nearly all IQ, Research is IQ with some FQ, and Social is where almost all the EQ lives. Tap one now.',
    waitFor: 'drawCard',
  },
  {
    id: 'hand',
    at: '.hand',
    title: 'That card is yours',
    body: 'The three circles at the bottom of a card are what it is worth in IQ, EQ and FQ. Some cards also carry a line of their own, like skipping your next turn, and that happens whether you like it or not.',
    next: 'Next',
  },
  {
    id: 'commit',
    at: '.slot.droppable',
    title: 'Now put cards into a project',
    body: 'You can reach the two projects beside you. Drag a card onto one, or tap the card and then tap the project. The circles on a project count down as it fills up.',
    waitFor: 'commit',
  },
  {
    id: 'together',
    at: '.slot.droppable',
    title: 'You are building it together',
    body: 'The player on the other side of that project is adding cards to the same one, and anything either of you puts in counts. But when it is finished, only the player who put the last card in takes the gold star. You build it together and one of you turns it in, so deciding when to finish it is half the game.',
    next: 'Next',
  },
  {
    id: 'end',
    at: '.hand-actions',
    title: 'Then pass it on',
    body: 'Put in as many cards as you like, but only into one project per turn. First player to three gold stars wins. End your turn and the rest of the table will play.',
    waitFor: 'endTurn',
  },
  {
    id: 'done',
    at: null,
    title: 'That is the whole game',
    body: 'You know everything you need. This game is still going, so you can play it out against the bots, or start a fresh one and choose who is playing.',
    // Finishing the walk through used to leave you standing in the middle of
    // a game nobody asked you whether you wanted. Now it asks.
    choices: [
      { label: 'Finish this game', kind: 'stay' },
      { label: 'Choose who to play with', kind: 'restart', primary: true },
    ],
  },
];

/**
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {(how: 'stay'|'restart'|'skip') => void} options.onDone
 *   'stay' to carry on with this game, 'restart' to go and pick a real one,
 *   'skip' when somebody closed the walk through part way.
 */
export function createCoach({ root, onDone }) {
  let index = 0;
  let bubble = null;
  let stopped = false;
  let waiting = 0;

  const layer = document.createElement('div');
  layer.className = 'coach-layer';
  root.append(layer);

  function show() {
    if (stopped) return;
    const step = STEPS[index];
    if (!step) return finish();
    layer.replaceChildren();

    // While the game is asking something, the coach gets out of the way
    // altogether. Its bubble sat over the modal telling the player to do
    // something the game would not accept, and its spotlight drew a large
    // empty gold rectangle across the help text, which reads as a glitch.
    const modal = root.querySelector('#modal');
    if (modal && !modal.hidden) {
      clearTimeout(waiting);
      waiting = setTimeout(show, 300);
      return;
    }

    // On a phone the two projects you can reach are hidden on the board and
    // shown in a row below it, so a selector can match something nobody can
    // see. Point at the ones the player is actually looking at.
    const targets = step.at
      ? [...root.querySelectorAll(step.at)].filter((node) => node.offsetParent !== null)
      : [];
    const target = targets[0] ?? null;
    if (target) {
      // One ring around all of them. A step that says "the two projects
      // beside you" used to light one and leave the other under the same
      // shade as the two you cannot reach. Two rings cannot be drawn,
      // because each one dims the whole screen around itself and would
      // cover the other's hole.
      const box = targets.reduce((acc, node) => {
        const r = node.getBoundingClientRect();
        return {
          left: Math.min(acc.left, r.left), top: Math.min(acc.top, r.top),
          right: Math.max(acc.right, r.right), bottom: Math.max(acc.bottom, r.bottom),
        };
      }, { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
      // If holding them all would light up most of the screen, the ring has
      // stopped pointing at anything. Fall back to the first.
      const wide = (box.right - box.left) * (box.bottom - box.top)
        > window.innerWidth * window.innerHeight * 0.55;
      const r = wide ? target.getBoundingClientRect() : box;
      const spot = document.createElement('div');
      spot.className = 'coach-spot';
      spot.style.left = `${r.left - 8}px`;
      spot.style.top = `${r.top - 8}px`;
      spot.style.width = `${(r.right ?? r.left + r.width) - r.left + 16}px`;
      spot.style.height = `${(r.bottom ?? r.top + r.height) - r.top + 16}px`;
      layer.append(spot);
    }

    bubble = document.createElement('div');
    bubble.className = 'coach-bubble';
    const h = document.createElement('h3');
    h.textContent = step.title;
    const p = document.createElement('p');
    p.textContent = step.body;
    const row = document.createElement('div');
    row.className = 'coach-row';

    const count = document.createElement('span');
    count.className = 'coach-count';
    count.textContent = `${index + 1} of ${STEPS.length}`;
    row.append(count);

    if (!step.choices) {
      const skip = document.createElement('button');
      skip.textContent = 'Skip';
      skip.addEventListener('click', () => finish('skip'));
      row.append(skip);
    }

    if (step.choices) {
      for (const choice of step.choices) {
        const button = document.createElement('button');
        if (choice.primary) button.className = 'go';
        button.textContent = choice.label;
        button.addEventListener('click', () => finish(choice.kind));
        row.append(button);
      }
    } else if (step.next) {
      const go = document.createElement('button');
      go.className = 'go';
      go.textContent = step.next;
      go.addEventListener('click', () => { index += 1; show(); });
      row.append(go);
    } else {
      const waiting = document.createElement('span');
      waiting.className = 'coach-waiting';
      waiting.textContent = 'Your move';
      row.append(waiting);
    }

    bubble.append(h, p, row);
    bubble.style.visibility = 'hidden';
    layer.append(bubble);
    // Measure it where it stands before deciding where it goes, so the side
    // placement knows how much room the bubble actually needs.
    place(bubble, target);
    bubble.style.visibility = '';
  }

  /**
   * Put the bubble where it can be read without covering what it points at.
   *
   * The step that says "tap this" must not sit on top of the thing to tap,
   * which is exactly what happened on a phone, where there is no room beside
   * anything. So this tries the four sides and then the corners of the
   * screen, and takes the first place that fits and leaves the target clear.
   * Only if nothing does, which happens when the target is the whole board,
   * does it settle for sitting over it.
   */
  function place(node, target) {
    node.style.left = node.style.right = node.style.top = node.style.bottom = '';
    node.style.transform = 'none';
    const w = node.offsetWidth || 352;
    const h = node.offsetHeight || 190;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const pad = 14;
    const edge = 12;

    if (!target) {
      // The last step points at nothing, and parking it near the bottom put
      // it across the top of the player's own cards. Centre it, then step up
      // if that still lands on the hand.
      const hand = root.querySelector('.hand');
      const box = hand && hand.offsetParent !== null ? hand.getBoundingClientRect() : null;
      const left = clamp((W - w) / 2, edge, W - w - edge);
      let top = clamp((H - h) / 2, edge, H - h - edge);
      if (box && box.width > 0 && top + h > box.top) {
        top = clamp(box.top - h - pad, edge, H - h - edge);
      }
      node.style.left = `${left}px`;
      node.style.top = `${top}px`;
      return;
    }

    const r = target.getBoundingClientRect();
    const midX = clamp(r.left + r.width / 2 - w / 2, edge, W - w - edge);
    const midY = clamp(r.top + r.height / 2 - h / 2, edge, H - h - edge);
    const candidates = [
      { left: midX, top: r.bottom + pad },
      { left: midX, top: r.top - h - pad },
      { left: r.right + pad, top: midY },
      { left: r.left - w - pad, top: midY },
      { left: clamp((W - w) / 2, edge, W - w - edge), top: H - h - edge },
      { left: clamp((W - w) / 2, edge, W - w - edge), top: edge },
    ];

    const onScreen = (c) => c.left >= edge && c.top >= edge
      && c.left + w <= W - edge && c.top + h <= H - edge;
    const misses = (c, box) => c.left + w <= box.left || c.left >= box.right
      || c.top + h <= box.top || c.top >= box.bottom;
    const clear = (c) => misses(c, r);

    // Your own cards and the projects within reach are what the walk through
    // is talking about, so sitting on them is nearly as bad as sitting on the
    // thing being pointed at. Best effort: if nowhere misses all of them, the
    // rule that it must never cover its own target still holds.
    const alsoKeepClear = [...root.querySelectorAll('.near-rail .slot'), root.querySelector('.hand')]
      .filter((n) => n && n.offsetParent !== null)
      .map((n) => n.getBoundingClientRect())
      .filter((box) => box.width > 0);

    const pick = candidates.find((c) => onScreen(c) && clear(c) && alsoKeepClear.every((box) => misses(c, box)))
      ?? candidates.find((c) => onScreen(c) && clear(c))
      ?? candidates.find(onScreen)
      ?? { left: clamp((W - w) / 2, edge, W - w - edge), top: clamp((H - h) / 2, edge, H - h - edge) };

    node.style.left = `${Math.round(pick.left)}px`;
    node.style.top = `${Math.round(pick.top)}px`;
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), Math.max(low, high));
  }

  function finish(how = 'skip') {
    stopped = true;
    clearTimeout(waiting);
    layer.remove();
    onDone(how);
  }

  return {
    start() { requestAnimationFrame(show); },
    /** The table tells the coach what the player just did. */
    saw(actionType) {
      const step = STEPS[index];
      if (!step || stopped) return;
      if (step.waitFor === actionType) {
        index += 1;
        setTimeout(show, 650);
      }
    },
    // After the frame, so the ring is measured against the layout that the
    // resize actually produced rather than the one being left behind.
    refresh() { if (!stopped) requestAnimationFrame(show); },
    stop() { stopped = true; clearTimeout(waiting); layer.remove(); },
  };
}
