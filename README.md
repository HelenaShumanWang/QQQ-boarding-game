# 3Q

A board game about college life by **Kate Morgan, Shuman Wang, Yuanzhe Dong and
Xi Liu**, made for Stanford CS 498D. Art by Kate Morgan.

This repo is the web app version. Four players, one device or four, pass-and-play
round a table or online in a room with a four letter code. You draw from the
Class, Research and Social decks, pour cards into the project beside you, and
finish it together with the neighbour who shares it. The star goes to whoever
puts the last card in. First to three stars wins.

## Where it is

The website is live, built from this repo, at
<https://helenashumanwang.github.io/QQQ-boarding-game/>. It is pass and play or
a game against three bots: the online rooms need a server, so they are only in
the version you run yourself.

That copy is built by `tools/build-site.js` and published from the `gh-pages`
branch. "Publish the website" below is how to push a new one.

The art in `client/art` and the PDF in `art-source` are Kate's. Credit her
wherever they travel.

## Screenshot

![The 3Q table, with Kate's board, the three decks in the middle, a project
between each pair of neighbours and a gold star on two of the
bars](docs/screenshot.png)

Every word and every number on those cards is drawn from `data/`. The paint is
Kate's, with her printed text lifted off so the app can write its own.

## Run it

You need [Node](https://nodejs.org) version 22.5 or newer. Nothing else.

```sh
node server/index.js
```

Open the link it prints, which is `http://localhost:3000`.

That is all. There is nothing to install, no build step and no `npm install`.
The app has zero dependencies: it is Node's own `node:http`, `node:sqlite` and
`node:crypto`, plain JavaScript modules the browser reads straight off disk, and
Kate's art as image files. If you prefer, `npm start` runs the same line.

To use a different port, run `PORT=4000 node server/index.js`.

## Four people on the same wifi

When the server starts it prints two addresses:

```
3Q is running.
  On this computer:   http://localhost:3000
  On the same wifi:   http://192.168.1.24:3000
```

Everyone on the same wifi opens that second address on their phone or laptop.
Then:

1. Everybody signs in. A playtester uses `tester1` to `tester4` with the team
   password. Anybody else can just type a name and leave the password empty.
2. One person taps **Play online** and then **Make a new room**. They get a four
   letter code like `KQTR`.
3. Everybody else taps **Play online**, types the code and joins.
4. Any seat still empty at the start can be filled with a bot, so three friends
   and a bot is a real game.

Room codes never use the letters I or O, because somebody always reads them out
loud across a table.

If the second address does not appear, or nobody can reach it, your wifi is
probably blocking devices from seeing each other. Guest networks and some campus
wifi do this. Use a phone hotspot instead, or use the tunnel below.

## A playtest with somebody far away

For a remote session, use a free Cloudflare quick tunnel. It needs no account.
Start the app first, then in a second terminal:

```sh
cloudflared tunnel --url http://localhost:3000
```

It prints a temporary web address that looks like
`https://something-random-words.trycloudflare.com`. Send that to your
playtesters and they can all join from wherever they are.

Two things to keep in mind:

* **Anyone who has that link can open the app and see Kate's art.** The link is
  long and random, so it is not going to be stumbled on, but it is not a
  password either. Share it with your playtesters and nobody else.
* **Stop the tunnel when the session ends.** Press Control C in that terminal.
  The address dies with it and a new one is made next time.

If you want the link itself to need the team password, set `GUESTS=off` before
starting the app. Then the only way in is a `tester` account.

## Signing in

| Who | Name | Password |
| --- | --- | --- |
| Playtesters | `tester1`, `tester2`, `tester3`, `tester4` | the team password |
| Everybody else | any name they like | leave it empty |

All four tester accounts share one password. It comes from the
`PLAYTEST_PASSWORD` setting. If you never set one, the app falls back to a
built in default that is written down in `server/auth.js`, which is fine for a
private repo and a kitchen table, and not fine for a tunnel.

To set your own, copy the example file and start the app with it:

```sh
cp .env.example .env          # then edit .env and put a real password in it
node --env-file=.env server/index.js
```

The app prints **where** the password came from when it starts, and never prints
the password itself, so a screenshot of a playtest gives nothing away.

The four accounts appear on their own the first time the app runs. There is no
sign up, no email and no reset. If you forget the password, change
`PLAYTEST_PASSWORD`, delete `playtest.db` and start again, which also throws away
the games recorded in it, so export the log first if you want to keep it.

## The playtest log

Every game writes itself down: who played, how many rounds, which projects got
finished, how much got wasted, and which of IQ, EQ or FQ a project was still
waiting on when the last card went in. That last one is the number the balance
argument turns on.

Read it at `http://localhost:3000/logs` while the app is running. It asks for
the team password. You can also pull it out as a spreadsheet:

```
http://localhost:3000/api/logs.csv?table=games
http://localhost:3000/api/logs.csv?table=turns
http://localhost:3000/api/logs.csv?table=projects
```

Everything lives in `playtest.db`, a single SQLite file next to the server. Copy
it, mail it, open it in any SQLite tool. It is not committed, so each of you has
your own.

## The balance simulator

This plays thousands of games with bots using the real rules, and reports how
many of them actually ended.

```sh
node tools/simulate.js
```

It takes about half a minute and prints one row per project size setting. For
more games per setting, or one row per game as a spreadsheet:

```sh
node tools/simulate.js --games 500
node tools/simulate.js --csv runs.csv
```

**What the numbers say is written up in [docs/balance.md](docs/balance.md).**
The short version is that it took two changes. The decks used to hand out far
more IQ than EQ or FQ while the projects asked for a roughly even split, and
fewer than half the games finished. The nine experience cards added after the
printed sheet closed most of that gap and took it to 99 games in 100, though
a game still ran thirteen rounds. Two points then came off every number on
every project card, and now every game finishes in about nine. That file has
the tables, the settings, and which flags of the simulator work today.

## The tests

Ninety three tests cover the rules engine. They need no server and no browser.

```sh
node --test
```

One file at a time also works, which is the quick way to stay put while you
change something:

```sh
node --test test/rules.test.js
node --test test/rules.test.js --test-name-pattern "Trade Day"
```

Note that `node --test test/` does not work on this build of Node. Use
`node --test` on its own, or name the files. There is more in
[test/README.md](test/README.md).

There is also a smoke test, which starts the server against a throwaway
database, asks for the pages and the files a player needs, checks that signing
in works and that the playtest log stays behind its password, and stops the
server again:

```sh
node tools/smoke.js
```

The tests say the rules are right. The smoke test says a fresh clone actually
runs, which is a different question and the one somebody hits first.

### What runs on its own

Every push and every pull request runs both of those on GitHub, on Node 22 and
Node 24, along with a parse of every file in the repo and a thirty game
simulation. It also rebuilds `artifact/index.html` and fails if the committed
copy has drifted, so the page published on claude.ai cannot quietly fall behind
the repo. See [.github/workflows/test.yml](.github/workflows/test.yml).

Nothing in that job installs anything, because the app has no dependencies and
the checks should not need what the app does not. The one check left out is the
type check over the rules engine, since it is the only one that needs a
download and could go red for reasons unrelated to the game. Run it yourself
with `npx tsc --noEmit -p jsconfig.json`.

## Rebuilding the art

**You almost certainly do not need to do this.** The finished art is committed in
`client/art`, so the app just works.

You only need it if Kate sends a new PDF. Drop it in at
`art-source/3Q_all_cards.pdf` and run:

```sh
python3 tools/art/build_art.py
```

That needs poppler (for `pdfimages`), Pillow and numpy, which is the one place
in this project that wants something installed. How it works, and what it does
to Kate's cards, is in [docs/art.md](docs/art.md).

If Kate can export blank frames with no words printed on them straight out of
Canva, those are better than anything this script can produce. See
[docs/art.md](docs/art.md) for how to drop them in.

## Printing the cards you cannot buy

Kate's printed sheet (`art-source/3Q_all_cards.pdf`) is the board, the backs,
the projects and sixty two experience cards. Three sets of cards have to be
cut again: the ten Changing World cards, which were never on it; the nine
experience cards written afterwards to bring the three decks to eighteen
each; and all twelve project cards, because a point came off every number on
every one of them and the sheet carries the old figures.

```sh
npm run print        # all thirty one, as 3Q-print-cards.pdf
npm run print:new    # only what a table with the older sheet still needs:
                     # the nine new experience cards, Winner's Dilemma, and
                     # Career Fair, whose wording changed. 3Q-new-cards.pdf
```

`print:new` is for a table that printed the Changing World cards before these
changes. It carries Career Fair because the old sheet says a player **may**
swap and the rule is that they **must**, which is a different game, so that
card has to be cut again. Any other card whose wording changes later goes in
the `REPRINT` set at the top of `tools/print/cards.js`.

It needs Playwright on the machine, which is the one thing in this project that
wants something installed, and it writes the PDF at the repository root.
Neither file is committed, because both are built from what is.

Nine cards to an A4 sheet. The experience and Changing World cards are 63.5 by
75.5mm and the project cards are the other shape, 61.8 by 91.2mm, both measured
off Kate's own file. The type is measured off her cards too: on an experience
card, titles at 4.95mm and the IQ, EQ and FQ at 4.8mm on one line; on a project
card, 6.7mm and 4.4mm, which is the bigger type her bigger card carries. Both
come out the same height on the page as her own printing. A title too long
for that size is stepped down until it fits, by the browser that is laying it
out, and the tool says which cards that happened to. A Changing World card's rule goes the
other way: it gets a box under a small drawing and the same pass grows the
type to fill it, up to 3.4mm, just under the card's own title. That is the
size the team's first printed Changing World cards were set at. Winner's
Dilemma, whose rule is a paragraph read out to the table, drops its drawing
altogether and takes the whole face below the blurb.

Every sheet of fronts is followed by its sheet of backs, so:

* print **on both sides**, **flipped on the long edge**, at **100 per cent**
* let the printer scale to fit and the cards come out the wrong size
* flip on the short edge and every back lands upside down
* cut straight across on the ticks in the margin; the cards butt together, so
  one cut takes the edge off two of them and both sides come apart at once

## Publish the website

Three steps, in this order. The date on the menu is written by hand rather than
read from the clock at build time, because the build has to produce the same
bytes tomorrow as it does today or the check in CI goes red for no reason.

```sh
node tools/stamp-build.js      # writes today onto the menu footer
node tools/build-site.js       # builds site/, the whole website
node tools/build-artifact.js   # rebuilds artifact/index.html, which CI checks
```

Commit what changed, then copy `site/` over a checkout of the `gh-pages` branch,
keeping that branch's `.nojekyll` and `README.txt`, and push it. GitHub does the
rest, and the new build is live a minute or so later. The date in the menu
footer is how you tell which build you are looking at.

## What is in the repo

```
data/              the card text and all the numbers, as JSON
                   edit these and the game changes, no code involved
shared/engine/     the rules, as pure functions with no screen and no network
                   the browser, the server and the simulator all run this
server/            the web server, the online rooms and the playtest log
client/            the app itself, served as plain modules with no build step
  art/             Kate's artwork, cut out of her print sheet
tools/
  simulate.js      the balance simulator
  smoke.js         starts the server and checks it answers
  stamp-build.js   writes the build date onto the menu footer
  build-site.js    builds site/, the website published on GitHub Pages
  build-artifact.js  builds the page published on claude.ai
  print/           the printable sheet: the Changing World cards and the nine
                   experience cards that are not on Kate's sheet
  art/             the pipeline that turns Kate's PDF into client/art
test/              the tests for the rules engine
docs/              these documents
art-source/        Kate's original print PDF
playtest.db        the games you have played. Not committed.
```

## More reading

* [docs/rules.md](docs/rules.md) how the game plays, and the questions the rules
  doc left open
* [docs/balance.md](docs/balance.md) what the simulator found, and what it means
  for the design
* [docs/art.md](docs/art.md) how Kate's PDF becomes the art in the app
* [docs/protocol.md](docs/protocol.md) how the pieces talk to each other, for
  whoever touches the code next
