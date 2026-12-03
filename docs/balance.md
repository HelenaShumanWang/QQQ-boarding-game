# Does 3Q finish?

Short answer: yes, every time, in about nine rounds. At the numbers printed on
the project cards, with the discard piles shuffled back in, 200 games out of
200 reach three stars.

It took two changes to get there, and this file is the before and after of
both. The first time this file was written the same setting finished 2 games
in 100, and the reason was never that the game was too long. It was that the
decks handed out one thing and the projects asked for another. Nine
experience cards added to the Research and Social decks closed most of that
gap and took it to 99 in 100, in thirteen rounds. Thirteen rounds was still
long for four people round a table, so two points then came off every number
on every project card, a point at a time, which took it to nine.

Everything in the first two sections is arithmetic on the data files.
Everything in the tables is measured by playing the shipped rules with the bot
in `shared/engine/bot.js`, four bots per game. Everything in the last section
is a judgement, and is labelled as one.

## The supply, and how it was fixed

Add up every experience card in the game. Fifty four cards holding 137 points:

| | IQ | EQ | FQ | total |
| --- | --- | --- | --- | --- |
| **The whole deck pays out** | 70 | 30 | 37 | 137 |
| **as a share** | 51% | 22% | 27% | |
| *before the nine new cards* | *63* | *15* | *25* | *103* |
| *as a share, before* | *61%* | *15%* | *24%* | |

Now add up what the twelve project cards ask for, as they are printed, and take
the average of one project:

| | IQ | EQ | FQ |
| --- | --- | --- | --- |
| **One project asks for, on average** | 5.8 | 3.3 | 5.7 |
| **as a share** | 40% | 22% | 38% |
| *after the first point came off* | *6.8* | *4.3* | *6.7* |
| *as the set was first printed* | *7.8* | *5.3* | *7.7* |

Taking two points off each number, a point at a time, is the whole of the
second change. It leaves each card's shape alone, so a project that leaned on
IQ still does, and it takes the average project from 20.8 points to 14.8. The
smallest number left on any card is two, so no stat comes free.

Divide the supply by what one project asks for, and you get how many projects'
worth of each stat exist in the whole game:

| | IQ | EQ | FQ |
| --- | --- | --- | --- |
| **Projects the deck can cover, now** | 12.0 | 9.2 | 6.5 |
| *after the first point came off* | *10.3* | *7.0* | *5.5* |
| *with the project numbers as printed* | *8.9* | *5.7* | *4.8* |
| *and before the nine new cards too* | *8.0* | *2.9* | *3.3* |

That is the whole fix. A player needs **three** finished projects to win and
four players draw from the same three decks, so twelve finished projects is the
most a game can want. There used to be enough EQ in the entire box for about
three of them and enough FQ for about three, and the table ran dry long before
anybody got near three stars. EQ is now up to nine projects' worth and FQ to
six and a half, and games finish.

The nine cards that did it are listed in
[docs/rules.md](rules.md#the-cards-that-are-not-on-the-printed-sheet). They are
ordinary experience cards. No rule text, no new mechanic, and not one project
card was made smaller.

IQ is still the stat in surplus. That has not changed and probably never will:
Class is an IQ deck and there are eighteen of them.

## The second reason, which matters just as much

A card put into a project is **stuck there until that project is finished**.

Four projects sit on the table at once. Cards spread across four unfinished
projects are gone from the game. They are not in anybody's hand, they are not
in a deck, and they are not in a discard pile where the reshuffle could bring
them back.

This is why the reshuffle setting still decides whether the game works. The
reshuffle only returns cards from projects that have **already** finished, so
it is worth nothing until projects start completing, and worth a great deal
once they do. The new cards got the first projects finishing; the reshuffle
compounds it from there. Turn the reshuffle off and the game still does not
work, which is the one thing about this picture that did not change.

## What happens when you play it

200 games per setting. Four bots, three stars to win, the star going to
whoever put the last card in.

| setting | reshuffle | ended | median rounds | median projects | last stat waited on (IQ/EQ/FQ) |
| --- | --- | --- | --- | --- | --- |
| **as printed** | **on** | **100%** | **9** | **6** | 33% / 3% / 64% |
| all at 80% | on | 100% | 6 | 6 | 34% / 6% / 60% |
| all at 70% | on | 100% | 6 | 7 | 33% / 5% / 61% |
| all at 60% (the short game) | on | 100% | 5 | 7 | 31% / 8% / 60% |
| all at 50% | on | 100% | 4 | 7 | 33% / 7% / 60% |
| EQ halved only | on | 100% | 8 | 6 | 26% / 0% / 74% |
| EQ halved and FQ at 60% | on | 100% | 6 | 7 | 59% / 4% / 37% |
| EQ at 35% and FQ at 40% | on | 100% | 6 | 6 | 78% / 4% / 18% |
| as printed | off | 17% | 8 | 5 | 32% / 6% / 62% |
| all at 60% (the short game) | off | 72% | 5 | 6 | 31% / 7% / 62% |

That is the output of `node tools/simulate.js --games 200`, which prints
exactly these rows.

For comparison, the same sweep one point ago: the printed row with the
reshuffle on ended 100% of the time in 10 rounds, and 7% with the reshuffle
off. At the numbers the set was first printed with: 99% in 13 rounds, and 3%
without the reshuffle. And before the nine experience cards existed as well: 45% with
the reshuffle on, 0% without it.

How to read the columns:

* **ended** is the share of games where somebody actually reached three stars.
  Everything else hit the forty round safety net with nobody there yet.
* **median rounds** counts only the games that ended, so it is "when a game
  ends, how long did it take".
* **median projects** is across all 200, finished or not.
* **last stat waited on** is which of the three a project was still short of
  right before it was finished. A high share for one stat means that stat was
  the bottleneck in the games that did finish.

Shared wins are not in the table because they no longer happen: the app gives
one star per project, to the player who turns it in, so two people cannot cross
their third star on the same project. Turn that setting off and the old
behaviour comes back, along with the old question of whether winning together
is a feature.

### A note on repeating these

Each figure comes from one run of 200 games. Running again with different seeds
moves every percentage by a few points, and the small ones move most, because
3% of 200 games is six games. The ordering of the rows and the size of the gaps
between them are stable. The exact digits are not. If you want tighter numbers,
run more games. The seeds are derived from the setting name, so re running the
same sweep on the same data gives the same table every time.

## What we think this means

Everything above is measurement. Everything here is our reading of it, and you
should feel free to disagree.

**Play the numbers on the cards.** Every setting below the top row is now a
choice about length rather than a repair. The printed numbers finish every
game in about nine rounds, which is an evening's play for four people and no
longer the marathon thirteen rounds was. If the table has somewhere to be, 80%
takes it to six, and the short game to five.

**Both fixes came from opposite ends, and the order mattered.** The nine
experience cards fixed the supply: they are worth 7 IQ, 15 EQ and 12 FQ
between them and they moved the printed row from 45% to 99%. That made the
game finishable. Taking two points off every project number then fixed
the length, 13 rounds to 9. Doing the second without the first would have been
the wrong move: it would have papered over a deck that could not pay for the
projects at any price.

**FQ is the bottleneck now, not EQ.** In the games that finish, the stat a
project was still waiting on at the end is FQ about 64% of the time and EQ
about 3%. Taking points off every number did not change that, because they
came off every stat equally. The rules doc's original hunch that EQ was the whole problem is now
not just half right, it is over. If anybody wants the game a little faster
without touching the project cards, FQ on the experience cards is the lever,
and the Class deck is where it is thinnest: eighteen cards carrying 7 FQ
between them.

**The fourth deck is probably unnecessary.** It was worth asking when EQ and FQ
covered three projects each. They now cover seven and five and a half, and the
game finishes every time. A fourth deck is still the bigger, more interesting
design move, but it is no longer a repair.

**Do not turn the reshuffle off.** 7% is 7%. Cheaper projects helped it a
little and nowhere near enough; the game needs the discards to come back.

## Running it again

```sh
node tools/simulate.js
```

About half a minute. It plays its own sweep of settings and prints a row for
each.

The flags, as they behave today:

| flag | what it does |
| --- | --- |
| `--games 500` | how many games per setting. 200 by default. |
| `--csv runs.csv` | one row per game, for a spreadsheet. |
| `--size balanced` | run one of the project sizes from `data/settings.json` by its key: `kate`, `balanced`, `easier-eq` or `short`. |
| `--scale 0.6` | run one made up size, every stat at the same multiplier. |
| `--eq 0.5 --fq 0.6` | run one made up size with a multiplier per stat. Any stat you leave out stays at 1. |
| `--reshuffle false` | decks that run out stay out. On by default. |

Every row in the table above comes out of the plain `node tools/simulate.js`
sweep, so nothing here needs a script of your own to reproduce.

**The simulator plays the shipped rules with the shipped bot.** It imports the
same `shared/engine/game.js` the app runs and reads the same `data/*.json`. So
the moment you change a number in `data/`, these results change too. Edit a
card, run the sweep, and see what it did. That is the whole point of it, and it
is how the nine new cards were checked before they were drawn.

The bot is a plain, sensible player: it works out which deck feeds what its
project is short of, it keeps feeding one project rather than spreading cards
over two, and it plays cards when they are worth at least as much as they
waste. It does not bluff, hoard or read the table. It also never plays Winner's
Dilemma, which no bot should, so the win rates above are the game played
properly. Real people will do better than it in some ways and much worse in
others, so treat these numbers as the shape of the problem rather than as a
prediction of your Tuesday evening.
