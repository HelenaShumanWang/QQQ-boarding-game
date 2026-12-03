/**
 * The screens around the table: the menu, setting a game up, signing in and
 * the online lobby. Each one clones a template out of index.html and wires it
 * up, so the markup stays in the HTML where it is easy to read.
 */

import { api } from './net.js';

function screen(root, id) {
  root.replaceChildren(document.getElementById(id).content.cloneNode(true));
  return root.firstElementChild;
}

/* ------------------------------------------------------------------ menu */

export function showMenu(root, { go }) {
  const node = screen(root, 't-menu');
  for (const button of node.querySelectorAll('[data-go]')) {
    button.addEventListener('click', () => go(button.dataset.go));
  }
  return node;
}

/* -------------------------------------------------------- game settings */

/**
 * The knobs the team turns between playtests. Everything here comes out of
 * data/settings.json, so adding a new project size to that file makes it
 * appear on this screen with no code change.
 *
 * @param {any} data
 * @param {any} current
 * @param {(settings: any) => void} onChange
 * @param {boolean} editable
 */
export function settingsBlock(data, current, onChange, editable = true) {
  const wrap = document.createElement('div');
  wrap.className = 'rule-settings';
  const chosen = { ...current };

  const sizes = document.createElement('div');
  sizes.className = 'rule-group';
  sizes.innerHTML = '<span>How big are the projects</span>';
  const sizeList = document.createElement('div');
  sizeList.className = 'chooser';
  for (const [key, size] of Object.entries(data.settings.projectSizes)) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'size';
    input.value = key;
    input.checked = chosen.defaultProjectSize === key;
    input.disabled = !editable;
    input.addEventListener('change', () => {
      chosen.defaultProjectSize = key;
      onChange(chosen);
    });
    const text = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = size.label;
    const note = document.createElement('small');
    note.textContent = size.blurb ?? '';
    text.append(title, note);
    label.append(input, text);
    sizeList.append(label);
  }
  sizes.append(sizeList);

  const extras = document.createElement('div');
  extras.className = 'rule-group';
  extras.innerHTML = '<span>The other rules</span>';
  const extraList = document.createElement('div');
  extraList.className = 'chooser';

  extraList.append(toggle({
    checked: chosen.creditForProject === 'finisher',
    editable,
    title: 'Only the player who turns it in gets the star',
    note: 'Both neighbours build a project and anything either of them adds counts, but the gold star goes to whoever puts the last card in. Turn this off and they both take one, which is the game the rules doc started from.',
    onChange: (on) => { chosen.creditForProject = on ? 'finisher' : 'both'; onChange(chosen); },
  }));

  extraList.append(toggle({
    checked: chosen.keepOneCard !== false,
    editable,
    title: 'Always keep a card in hand',
    note: 'You may never empty your hand. The only card you can play out of your last one is the card that wins you the game.',
    onChange: (on) => { chosen.keepOneCard = on; onChange(chosen); },
  }));

  extraList.append(toggle({
    checked: chosen.reshuffleDiscards,
    editable,
    title: 'Shuffle the discards back in',
    note: 'When a deck runs out, its discard pile is shuffled and becomes the new deck. With this off, a deck that runs out stays out, and most games never finish.',
    onChange: (on) => { chosen.reshuffleDiscards = on; onChange(chosen); },
  }));

  extraList.append(toggle({
    checked: chosen.tieBreak === 'finisher',
    editable,
    title: 'One winner, not two',
    note: 'Only matters when both partners take a star, because then they can reach the last one together. With this on, the player who placed the final card takes the win.',
    onChange: (on) => { chosen.tieBreak = on ? 'finisher' : 'shared'; onChange(chosen); },
  }));

  const stars = document.createElement('label');
  stars.innerHTML = '<div><b>Stars needed to win</b><small>The board has three slots on each player\u2019s bar, so three is what it expects.</small></div>';
  const starInput = document.createElement('input');
  starInput.type = 'number';
  starInput.min = '1';
  starInput.max = '5';
  starInput.value = String(chosen.starsToWin);
  starInput.disabled = !editable;
  starInput.style.maxWidth = '5rem';
  starInput.addEventListener('change', () => {
    chosen.starsToWin = Math.max(1, Math.min(5, Number(starInput.value) || 3));
    starInput.value = String(chosen.starsToWin);
    onChange(chosen);
  });
  stars.prepend(starInput);
  extraList.append(stars);

  extras.append(extraList);
  wrap.append(sizes, extras);
  return wrap;
}

function toggle({ checked, title, note, onChange, editable }) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = Boolean(checked);
  input.disabled = !editable;
  input.addEventListener('change', () => onChange(input.checked));
  const text = document.createElement('div');
  const b = document.createElement('b');
  b.textContent = title;
  const small = document.createElement('small');
  small.textContent = note;
  text.append(b, small);
  label.append(input, text);
  return label;
}

/* ------------------------------------------------- pass and play setup */

export function showSetup(root, { data, go, onStart, remembered }) {
  const node = screen(root, 't-setup');
  node.querySelector('[data-go]').addEventListener('click', () => go('menu'));

  const defaults = remembered ?? ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
  const names = node.querySelector('#names');
  const inputs = [];
  for (let i = 0; i < 4; i += 1) {
    const label = document.createElement('label');
    label.className = 'field';
    const span = document.createElement('span');
    span.textContent = `Seat ${i + 1}${i === 0 ? ', goes first' : ''}`;
    const input = document.createElement('input');
    input.value = defaults[i] ?? `Player ${i + 1}`;
    input.maxLength = 18;
    label.append(span, input);
    names.append(label);
    inputs.push(input);
  }

  let settings = { ...data.settings };
  node.querySelector('#settings').append(
    settingsBlock(data, settings, (next) => { settings = next; }),
  );

  node.querySelector('#start').addEventListener('click', () => {
    const players = inputs.map((input, i) => ({
      id: `local-${i}`,
      name: input.value.trim() || `Player ${i + 1}`,
    }));
    onStart({ players, settings });
  });
  return node;
}

/* ---------------------------------------------------------- signing in */

export function showSignIn(root, { go, onSignedIn }) {
  const node = screen(root, 't-signin');
  node.querySelector('[data-go]').addEventListener('click', () => go('menu'));
  const name = node.querySelector('#name');
  const password = node.querySelector('#password');
  const error = node.querySelector('#error');
  const submit = node.querySelector('#signin');

  async function run() {
    const who = name.value.trim();
    if (!who) {
      error.textContent = 'Put a name in first.';
      error.hidden = false;
      return;
    }
    submit.disabled = true;
    error.hidden = true;
    try {
      const result = password.value
        ? await api('/api/login', { method: 'POST', body: { name: who, password: password.value } })
        : await api('/api/guest', { method: 'POST', body: { name: who } });
      onSignedIn(result);
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      submit.disabled = false;
    }
  }

  submit.addEventListener('click', run);
  password.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  name.focus();
  return node;
}

/* ------------------------------------------------------- online lobby */

export function showOnline(root, { go, session, onCreate, onJoin }) {
  const node = screen(root, 't-online');
  node.querySelector('[data-go]').addEventListener('click', () => go('menu'));
  node.querySelector('#who').textContent = session.user.name;
  const code = node.querySelector('#code');
  const error = node.querySelector('#error');

  node.querySelector('#create').addEventListener('click', onCreate);
  node.querySelector('#join').addEventListener('click', () => {
    const value = code.value.trim().toUpperCase();
    if (value.length !== 4) {
      error.textContent = 'A room code is four letters.';
      error.hidden = false;
      return;
    }
    error.hidden = true;
    onJoin(value);
  });
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') node.querySelector('#join').click(); });
  return {
    node,
    fail(message) {
      error.textContent = message;
      error.hidden = false;
    },
  };
}

export function showLobby(root, { data, go, room, session, send }) {
  const node = screen(root, 't-lobby');
  node.querySelector('[data-go]').addEventListener('click', () => go('leave'));
  const codeEl = node.querySelector('#code');
  const seatsEl = node.querySelector('#seats');
  const startEl = node.querySelector('#start');
  const hintEl = node.querySelector('#hint');
  const settingsEl = node.querySelector('#settings');

  function paint(next) {
    const amHost = Boolean(next.isHost);
    codeEl.textContent = next.code;
    seatsEl.replaceChildren();
    for (const chair of next.seats) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.className = 'seat-n0';
      const mine = chair.seat === next.youAre;
      label.textContent = chair.kind === 'empty'
        ? 'Empty seat'
        : `${chair.name}${chair.kind === 'bot' ? ' (bot)' : ''}${mine ? ' (you)' : ''}`;
      li.append(label);

      if (chair.kind === 'empty') {
        if (next.youAre === null || next.youAre === undefined) {
          li.append(action('Sit here', () => send({ t: 'takeSeat', seat: chair.seat })));
        }
        if (amHost) {
          li.append(action('Add a bot', () => send({ t: 'addBot', seat: chair.seat })));
        }
      } else if (chair.kind === 'bot' && amHost) {
        li.append(action('Remove', () => send({ t: 'removeBot', seat: chair.seat })));
      } else if (chair.away) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = 'away';
        li.append(tag);
      }
      seatsEl.append(li);
    }

    startEl.disabled = !amHost || !next.canStart;
    startEl.textContent = amHost
      ? (next.canStart ? 'Start the game' : 'Waiting for four seats')
      : 'Waiting for the host to start';
    hintEl.textContent = amHost
      ? 'Share that code. You can fill any empty seat with a bot if somebody cannot make it.'
      : 'Share that code. The host starts the game.';

    settingsEl.replaceChildren(settingsBlock(
      data,
      next.settings,
      (settings) => send({ t: 'updateSettings', settings }),
      amHost,
    ));
  }

  function action(text, onClick) {
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
  }

  startEl.addEventListener('click', () => send({ t: 'startGame' }));
  paint(room);
  return { node, paint };
}
