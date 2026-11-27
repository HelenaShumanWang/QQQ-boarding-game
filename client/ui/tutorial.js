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
    body: 'You are at the bottom. The three decks in the middle are Class in green, Research in blue and Social in purple. A project sits between you and each neighbour.',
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
    body: 'The player on the other side of that project is adding cards to the same one. When it has all the IQ, EQ and FQ it asked for, you both take a gold star. That is why you never win alone.',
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
    at: '.stage',
    title: 'That is the whole game',
    body: 'Keep playing against the bots for as long as you like, or go back and start a real one.',
    next: 'Finish',
  },
];

/**
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {() => void} options.onDone
 */
export function createCoach({ root, onDone }) {
  let index = 0;
  let bubble = null;
  let stopped = false;

  const layer = document.createElement('div');
  layer.className = 'coach-layer';
  root.append(layer);

  function show() {
    if (stopped) return;
    const step = STEPS[index];
    if (!step) return finish();
    layer.replaceChildren();

    const target = root.querySelector(step.at);
    const spot = document.createElement('div');
    spot.className = 'coach-spot';
    if (target) {
      const r = target.getBoundingClientRect();
      spot.style.left = `${r.left - 8}px`;
      spot.style.top = `${r.top - 8}px`;
      spot.style.width = `${r.width + 16}px`;
      spot.style.height = `${r.height + 16}px`;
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

    const skip = document.createElement('button');
    skip.textContent = 'Skip';
    skip.addEventListener('click', finish);
    row.append(skip);

    if (step.next) {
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

  function place(node, target) {
    node.style.left = node.style.right = node.style.top = node.style.bottom = '';
    if (!target) {
      node.style.left = '50%';
      node.style.bottom = '12%';
      node.style.transform = 'translateX(-50%)';
      return;
    }
    const r = target.getBoundingClientRect();
    const width = node.offsetWidth || 352;
    const height = node.offsetHeight || 190;

    // On a wide screen there is usually room beside the thing being pointed
    // at, and putting the bubble there keeps the hand and the board clear.
    const roomLeft = r.left;
    const roomRight = window.innerWidth - r.right;
    if (Math.max(roomLeft, roomRight) > width + 40) {
      const onRight = roomRight >= roomLeft;
      node.style.transform = 'none';
      node.style[onRight ? 'left' : 'right'] = `${(onRight ? r.right : window.innerWidth - r.left) + 20}px`;
      node.style.top = `${clamp(r.top + r.height / 2 - height / 2, 12, window.innerHeight - height - 12)}px`;
      return;
    }

    const below = r.bottom + height + 24 < window.innerHeight;
    node.style.transform = 'translateX(-50%)';
    node.style.left = `${clamp(r.left + r.width / 2, width / 2 + 8, window.innerWidth - width / 2 - 8)}px`;
    if (below) node.style.top = `${r.bottom + 14}px`;
    else node.style.bottom = `${Math.max(12, window.innerHeight - r.top + 14)}px`;
  }

  function clamp(value, low, high) {
    return Math.min(Math.max(value, low), Math.max(low, high));
  }

  function finish() {
    stopped = true;
    layer.remove();
    onDone();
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
    refresh() { if (!stopped) show(); },
    stop() { stopped = true; layer.remove(); },
  };
}
