# How the pieces talk to each other

Short version: the game engine in `shared/engine` is the only thing that knows
the rules. The server owns one copy of the state per room and is the only thing
allowed to change it. The browser draws what it is told and asks for actions.
Pass and play skips the server entirely and runs the same engine in the page.

Everything here is plain JSON over one WebSocket, plus a handful of ordinary
HTTP routes for signing in and reading the playtest log.

## Files and who owns them

```
data/                 the numbers and the card text, read by everything
shared/engine/        the rules, with no idea what a screen or a socket is
  rng.js              seeded random, so a game can be replayed
  game.js             createGame, applyAction, legalActions, viewFor
  data.js             reads and checks the data files
  bot.js              the player that fills an empty seat
  load-node.js        the same, but reading from disk
server/               node:http, node:sqlite and a hand written WebSocket
client/               the browser app, served as plain ES modules
tools/                the art pipeline and the balance simulator
```

There is no build step anywhere. The browser loads the same `shared/engine`
files the server does, served at `/shared/...`.

## Signing in

```
POST /api/login     { name, password }      ->  { token, user }
POST /api/guest     { name }                ->  { token, user }
GET  /api/me        Authorization: Bearer   ->  { user }
```

Accounts are seeded on first run: `tester1` to `tester4`, all sharing the one
password in `PLAYTEST_PASSWORD`. There is no email, no reset flow and nothing
personal stored. A guest just picks a name. The token is a random string held
in the `sessions` table and in the browser's local storage.

## The socket

Connect to `/ws` and send `hello` first. Every message is
`{ "t": "<name>", ... }`.

### From the browser

| message | sent when | fields |
| --- | --- | --- |
| `hello` | right after connecting | `token` |
| `createRoom` | starting an online game | `settings` |
| `joinRoom` | typing a room code | `code` |
| `leaveRoom` | going back to the menu | |
| `takeSeat` | sitting down | `seat` |
| `addBot` | filling an empty seat | `seat` |
| `removeBot` | freeing a seat again | `seat` |
| `updateSettings` | host changes the size setting | `settings` |
| `startGame` | host starts, needs four seats filled | |
| `action` | playing | `action` (see below) |
| `ping` | every 25 seconds | |

### From the server

| message | meaning | fields |
| --- | --- | --- |
| `welcome` | signed in | `user` |
| `room` | the lobby changed | `room` |
| `state` | the game changed | `state`, `events` |
| `error` | the last message was refused | `message` |
| `pong` | | |

`state` is always `viewFor(state, yourSeat)`, so other people's hands arrive as
a count and never as card ids. `events` is the list the engine returned for
that action, which is what the screen animates.

## Game actions

These are the only shapes `applyAction` accepts. The server checks the seat
against the connection before passing one through, so a client cannot play for
somebody else.

```js
{ type: 'drawCard',        seat, deck }            // deck: class | research | social
{ type: 'commit',          seat, slot, cardIds }   // one slot per turn
{ type: 'endTurn',         seat }
{ type: 'discardFromHand', seat, cardId }          // answering a card's own text
{ type: 'worldChoice',     seat, cardId }          // answering a Changing World card
```

A turn is: `drawCard`, then any number of `commit` calls into one slot, then
`endTurn`. Drawing a Changing World card puts the turn into the `world` phase
instead; once everyone who owes an answer has sent `worldChoice`, the phase
goes back to `draw` and the same player draws again.

## Events

What the screen animates. Every one carries a `type`.

```
cardDrawn      { seat, cardId, deck, fromWorld? }
cardDiscarded  { seat, cardId, reason }       worthNothing | cardText | sleptThroughClass
committed      { seat, slot, cardIds, added }
projectFinished{ slot, projectId, partners, overshoot }
starAwarded    { seat, stars }
projectDealt   { slot, projectId }
worldDrawn     { seat, cardId }
askWorldDiscard{ deck, waiting }
askTrade       { waiting }
askDiscard     { seat, deck, choices }
traded         { seats, cardIds }
worldResolved  { cardId }
skipQueued     { seat }
turnSkipped    { seat }
turnStarted    { seat, round }
turnEnded      { seat }
deckEmpty      { deck, seat }
gameOver       { winner, stars, ranOut? }
```

## The playtest log

Every game writes to `playtest.db`, a SQLite file beside the server. Four
tables:

```sql
users    (id, name, password_hash, is_tester, created_at)
sessions (token, user_id, created_at)
games    (id, seed, mode, size_key, scale_json, reshuffle, stars_to_win,
          players_json, started_at, ended_at, rounds, projects_done,
          winner, ended, abandoned)
turns    (id, game_id, round, seat, player_name, deck_drawn, card_drawn,
          slot, cards_committed, iq_added, eq_added, fq_added, overshoot,
          seconds)
projects (id, game_id, project_id, round, partners_json, cards, overshoot)
```

Read it at `/logs` in the browser, or pull it as CSV:

```
GET /api/logs                 recent games as JSON
GET /api/logs.csv?table=games|turns|projects
GET /api/logs/summary         the numbers worth watching
```

All of those need the team password, the same one the testers use.

A pass and play game on a device with no server keeps its log in local storage
and offers to upload it next time there is one.
